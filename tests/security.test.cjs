'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { stageSite, publicFiles } = require('../scripts/stage-site.cjs');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('form-provider abuse protection remains enabled on both forms', () => {
    const forms = [...read('index.html').matchAll(/<form\b[^>]*action="https:\/\/formsubmit\.co\/[^\"]+"[^>]*>([\s\S]*?)<\/form>/g)];
    assert.equal(forms.length, 2);
    // Browsers may check redirect destinations as well as the initial form URL.
    const policy = read('index.html').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    for (const [, destination] of read('index.html').matchAll(/name="_next" value="([^"]+)"/g)) {
        assert.ok(policy.includes(new URL(destination).origin));
    }
    for (const [, content] of forms) {
        assert.match(content, /name="_captcha" value="true"/);
        assert.match(content, /name="_honey"[^>]*tabindex="-1"[^>]*style="display:none"/);
        assert.doesNotMatch(content, /name="_captcha" value="false"/);
        assert.match(content, /name="_url" value="https:\/\/www\.boomistudio\.com\/"/);
        assert.match(content, /name="_template" value="table"/);
        assert.match(content, /name="email"[^>]*required/);
        const destination = content.match(/name="_next" value="([^"]+)"/)[1];
        assert.equal(new URL(destination).hostname, read('CNAME').trim());
        assert.ok(fs.existsSync(path.join(root, new URL(destination).pathname)));
    }
});

test('FormSubmit keeps native POST, prevents duplicate clicks and recovers on Back or failed navigation', () => {
    const windowEvents = {};
    const timers = new Map();
    let nextTimer = 0;
    const button = { textContent: 'Send Message', disabled: false };
    const attributes = {};
    let submit;
    const form = {
        querySelector: () => button,
        addEventListener: (_, callback) => { submit = callback; },
        setAttribute: (key, value) => { attributes[key] = value; },
        removeAttribute: key => { delete attributes[key]; }
    };
    vm.runInNewContext(read('formsubmit.js'), {
        document: { querySelectorAll: () => [form] },
        window: { addEventListener: (name, callback) => { windowEvents[name] = callback; } },
        setTimeout: callback => { timers.set(++nextTimer, callback); return nextTimer; },
        clearTimeout: id => timers.delete(id)
    });
    const event = () => ({ defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });
    const first = event();
    submit(first);
    assert.equal(first.defaultPrevented, false, 'Native form navigation must proceed');
    assert.equal(button.disabled, true);
    assert.equal(attributes['aria-busy'], 'true');
    const duplicate = event();
    submit(duplicate);
    assert.equal(duplicate.defaultPrevented, true);
    windowEvents.pagehide();
    assert.equal(timers.size, 0);
    windowEvents.pageshow();
    assert.equal(button.disabled, false);
    assert.equal(button.textContent, 'Send Message');
    assert.equal(attributes['aria-busy'], undefined);
    submit(event());
    [...timers.values()][0]();
    assert.equal(button.disabled, false, 'Failed navigation must allow retry');
    assert.equal(timers.size, 0);
    const cancelled = event();
    cancelled.preventDefault();
    submit(cancelled);
    assert.equal(button.disabled, false);
});

test('public pages set early baseline policy and pin versioned CDN resources', () => {
    for (const name of ['index.html', 'contact-submission.html', 'quote-submission.html']) {
        const html = read(name);
        const policy = html.indexOf('http-equiv="Content-Security-Policy"');
        assert.ok(policy > 0 && policy < html.indexOf('<script'));
        assert.match(html, /object-src 'none'; base-uri 'none'; form-action/);
        assert.match(html, /name="referrer" content="strict-origin-when-cross-origin"/);
        assert.doesNotMatch(html, /kit\.fontawesome\.com/);
        const resources = html.match(/<(?:link|script)\b[^>]*(?:cdnjs\.cloudflare\.com|ajax\.googleapis\.com)[^>]*>/g) || [];
        assert.ok(resources.length);
        for (const resource of resources) {
            assert.match(resource, /integrity="sha384-[A-Za-z0-9+/]{64}"/);
            assert.match(resource, /crossorigin="anonymous"/);
        }
    }
});

test('thank-you pages work without storage or referrer gates', () => {
    for (const name of ['contact-submission.html', 'quote-submission.html']) {
        const html = read(name);
        assert.doesNotMatch(html, /submission-access\.js|formSubmitted|document\.referrer|Invalid Access/);
    }
});

test('deployment excludes backups, private files and non-asset files', t => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'boom-security-'));
    t.after(() => {
        // Only remove this test's generated directory under the system temp root.
        assert.equal(path.dirname(tempRoot), path.resolve(os.tmpdir()));
        assert.ok(path.basename(tempRoot).startsWith('boom-security-'));
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });
    const fixture = path.join(tempRoot, 'source');
    fs.mkdirSync(fixture);
    for (const name of [...publicFiles, 'index - Copy.html', '.env', 'SECURITY.md']) {
        fs.writeFileSync(path.join(fixture, name), 'fixture');
    }
    fs.mkdirSync(path.join(fixture, '.git'));
    fs.mkdirSync(path.join(fixture, 'images'));
    fs.mkdirSync(path.join(fixture, '3dmodels'));
    fs.writeFileSync(path.join(fixture, 'images', 'logo.PNG'), 'image');
    fs.writeFileSync(path.join(fixture, 'images', 'secret.txt'), 'private');
    fs.writeFileSync(path.join(fixture, 'images', '.private.png'), 'private');
    fs.writeFileSync(path.join(fixture, '3dmodels', 'model.glb'), 'model');
    const output = path.join(tempRoot, 'public');
    stageSite(fixture, output);
    assert.deepEqual(fs.readdirSync(output).sort(), [...publicFiles, 'images', '3dmodels'].sort());
    assert.deepEqual(fs.readdirSync(path.join(output, 'images')), ['logo.PNG']);
    assert.deepEqual(fs.readdirSync(path.join(output, '3dmodels')), ['model.glb']);
    assert.throws(() => stageSite(fixture, output), /EEXIST/);
});

test('deployment actions use immutable commits and never upload the repository root', () => {
    const workflow = read('.github/workflows/static.yml');
    for (const [, reference] of workflow.matchAll(/uses:\s*(\S+)/g)) {
        assert.match(reference, /^actions\/[a-z-]+@[a-f0-9]{40}$/);
    }
    assert.match(workflow, /persist-credentials: false/);
    assert.match(workflow, /path: '\.site'/);
    assert.doesNotMatch(workflow, /path: '\.'/);
});

test('all local scripts and inline classic scripts parse', () => {
    for (const name of ['mini-game.js', 'formsubmit.js']) new vm.Script(read(name), { filename: name });
    for (const name of ['index.html', 'contact-submission.html', 'quote-submission.html']) {
        for (const [, attrs, source] of read(name).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
            if (!/\bsrc=|type="module"/.test(attrs)) new vm.Script(source, { filename: name });
        }
    }
});
