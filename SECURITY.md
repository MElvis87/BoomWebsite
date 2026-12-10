# Website security review

Reviewed 7 December 2026. Scope: repository source, static Pages deployment,
browser code and passive HTTP response checks. No attack traffic or form
submissions were sent. Changes need deployment before they protect the live site.

## Changes

- Migrated both enquiry forms to SilentForms with its off-screen honeypot.
  Provider-side filtering applies; CAPTCHA requires separate provider settings
  and a matching widget, and is not enabled by the old FormSubmit flag.
- Deployment stages an explicit list of public pages, scripts, styles and media.
  The backup `index - Copy.html`, tests, documentation, dotfiles and future private
  repository files are excluded. Symlinked assets are rejected.
- Pinned GitHub Actions to verified upstream commit IDs and disabled persisted
  checkout credentials. Security regression checks run before publication.
- Removed the redundant remotely mutable Font Awesome JavaScript kit. Existing
  icons use the versioned stylesheet. Added SHA-384 integrity checks to that
  stylesheet and the versioned model-viewer entry script.
- Added an early baseline meta CSP to all published HTML: block objects and base
  URL overrides, constrain form destinations, and upgrade insecure resources.
  This deliberately does not restrict scripts: existing inline scripts and the
  dynamic Zoho integration require further compatibility work before a strict
  script policy can be enforced. This is not comprehensive XSS protection.
- Set an explicit cross-origin referrer policy. Removed the thank-you navigation
  gate so provider redirects also work without referrer information or storage.
  These pages are public; viewing one is not proof of message delivery.
- Corrected the newsletter iframe target name and stopped reporting verified
  subscription success when a cross-origin response cannot be read.

## Remaining host and provider controls

- Passive checks found HTTP redirects to HTTPS and an HSTS header on the live
  `www` site. The response did not include CSP, X-Frame-Options, or
  X-Content-Type-Options. Configure an HTTPS proxy or host capable of sending
  response headers to add `Content-Security-Policy: frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and a suitable
  Permissions-Policy (for example disabling camera, microphone and geolocation).
  `frame-ancestors` and X-Frame-Options cannot be enforced with HTML meta tags.
  No ineffective `_headers` file was added to this GitHub Pages deployment.
- SilentForms and Zoho must enforce spam limits, verification, validation and
  email-delivery safeguards server-side. Client fields can be bypassed.
  The browser changes do not make endpoints private or implement rate limiting.
- The SilentForms form key is public by design; it is not a private API token.
  Configure allowed domains and confirmed extra recipients in its dashboard.
  Never add SMTP passwords, private API tokens or CAPTCHA secrets to source.
- The dynamic Zoho script still has page privileges and is not integrity pinned.
  SRI on model-viewer covers its entry file, not dynamically fetched dependencies.
  A future strict CSP should use external scripts or hashes, test the integrations,
  and remove inline-handler allowances rather than broadly trusting all HTTPS.
- Enable repository/account MFA, branch protection and review requirements in
  GitHub, and verify domain ownership in Pages settings. These account controls
  were not inspected or changed during this source review.
- The old backup stays in the repository but is excluded from future workflow
  deployments. Deploy through the workflow; publishing the repository root via a
  branch or another host bypasses the allowlist. After deployment verify the old
  backup URL returns 404 and test contact, quote, newsletter, video and 3D flows.

No obvious private keys or credentials were identified in the reviewed tracked
source. Static blog HTML and game templates are developer-controlled literals;
they were not treated as demonstrated user-input XSS. This review is not a
guarantee against all vulnerabilities or a third-party service audit.

The real staging check confirmed that required scripts, styles and 3D models
are included. It also found an existing `images/team.jpg` reference with no matching
source file; this unrelated missing media reference was left unchanged.

## Verification

Run `node --test tests/security.test.cjs`. The dependency-free checks cover form
protection, canonical redirect URLs, native POST and retry behavior, public
thank-you navigation, policy placement, integrity attributes, deployment exclusions,
immutable action references and script syntax.
Run `node scripts/stage-site.cjs` in a clean checkout to produce `.site`.

## SilentForms setup and delivery check

Both enquiries POST to `https://silentforms.com/api/submit` with the supplied
public form key. They retain separate `_subject` settings and canonical `redirect`
URLs for the contact and quote thank-you pages. The visitor's `email` field sets
Reply-To. Both use an off-screen `sf_extra` honeypot. FormSubmit-only fields were
removed. The privacy notice and CSP form destination list were updated.

The independent `enquiry-forms.js` script keeps native POST navigation, prevents
accidental double submissions and restores controls on Back or failed navigation.
No client script claims confirmed email delivery.

Before testing live:

1. Confirm the key belongs to `info@boomistudio.com` and notifications are enabled.
2. Add `elvismukuru23@gmail.com` and `nanjwanlongji@gmail.com` as extra recipients
   in SilentForms and have each confirm. HTML CC fields alone cannot enable them.
3. If domain restriction is enabled, allow `boomistudio.com` and
   `www.boomistudio.com` as required by the dashboard.
4. Leave the dashboard's redirect override unset: both forms share a key but
   provide distinct redirect URLs in HTML.
5. Deploy the changes and submit one clearly labelled test through each form.
   Verify received fields, subject, Reply-To, main and extra inbox delivery,
   and the correct thank-you page. Check the provider's Spam view if needed.
6. If CAPTCHA is enabled in the dashboard, integrate its corresponding widget
   and server-side settings before going live. This migration adds no widget.

Local checks do not send submissions or verify the key's recipient or inbox
receipt. No live test emails were sent during this migration.

References: [SilentForms setup](https://silentforms.com/docs),
[CSP form destinations](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/form-action),
[CSP framing restrictions](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).
