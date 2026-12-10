'use strict';

const fs = require('node:fs');
const path = require('node:path');

const publicFiles = [
    'index.html', 'contact-submission.html', 'quote-submission.html',
    'boom-retouch.css', 'mini-game.css', 'mini-game.js', 'enquiry-forms.js', 'CNAME'
];
const assetExtensions = {
    images: new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg', '.ico']),
    '3dmodels': new Set(['.glb'])
};

function stageSite(root, destination) {
    // Require a fresh directory so old deployment files cannot linger.
    fs.mkdirSync(destination);
    function copy(source, target, extensions) {
        const stat = fs.lstatSync(source);
        if (stat.isSymbolicLink()) throw new Error('Symlinks cannot be published: ' + source);
        if (stat.isDirectory()) {
            fs.mkdirSync(target);
            for (const name of fs.readdirSync(source)) {
                if (!name.startsWith('.')) copy(path.join(source, name), path.join(target, name), extensions);
            }
        } else if (stat.isFile() && (!extensions || extensions.has(path.extname(source).toLowerCase()))) {
            fs.copyFileSync(source, target);
        }
    }
    for (const name of publicFiles) copy(path.join(root, name), path.join(destination, name));
    for (const [name, extensions] of Object.entries(assetExtensions)) {
        copy(path.join(root, name), path.join(destination, name), extensions);
    }
}

if (require.main === module) stageSite(path.resolve(__dirname, '..'), path.resolve(__dirname, '..', '.site'));
module.exports = { stageSite, publicFiles };
