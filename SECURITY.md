# Website security review

Reviewed 7 December 2026. Scope: repository source, static Pages deployment,
browser code and passive HTTP response checks. No attack traffic or form
submissions were sent. Changes need deployment before they protect the live site.

## Changes

- Enabled FormSubmit CAPTCHA on both enquiry forms and added the provider's
  honeypot field. This adds a provider-hosted verification step when required.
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
- FormSubmit and Zoho must enforce spam limits, verification, validation and
  email-delivery safeguards server-side. Attackers can bypass or replace client
  HTML fields, including `_captcha`, `_cc` and honeypots. The browser changes do
  not make public endpoints private or provide server-side rate limiting.
- Public FormSubmit recipient and CC addresses remain visible to preserve
  delivery behavior. Configure private recipients and domain restrictions in a
  provider dashboard or a server-side form endpoint if supported. Never add SMTP
  passwords, provider API secrets or CAPTCHA secret keys to this repository.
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

## FormSubmit setup and delivery check

Both enquiry forms POST to `https://formsubmit.co/info@boomistudio.com`, preserving
the existing two CC recipients. Each has a distinct email subject, an `email`
field for replies, CAPTCHA, a honeypot, a table-format email template, an explicit
`_url` source and a canonical `https://www.boomistudio.com/` thank-you destination.
The site uses native form navigation so provider verification can finish normally.
Client feedback prevents accidental duplicate submissions and resets on Back or
after a failed navigation. No client script claims confirmed email delivery.

After deploying:

1. Open the HTTPS website and submit a clearly labeled test through each form.
2. Complete FormSubmit's CAPTCHA. If an activation email arrives at
   `info@boomistudio.com`, follow its confirmation link. Check Spam/Junk as well.
3. After activation, repeat each test and verify receipt in the main inbox and
   both CC inboxes, correct subject and fields, and Reply-To addressing.
4. Confirm the contact and quote forms reach their respective thank-you pages.
5. If activation email never arrives, verify that `info@boomistudio.com` accepts
   ordinary incoming mail before contacting FormSubmit support.

No live enquiry or activation email was sent as part of these local checks.

References: [FormSubmit protection fields](https://formsubmit.co/documentation),
[CSP form destinations](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/form-action),
[CSP framing restrictions](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).
