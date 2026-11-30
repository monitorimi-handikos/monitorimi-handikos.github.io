# Handikos Ferizaj monitoring application

This is an independent application. Never copy credentials or data from another Firebase project. Production project: `handikos-ferizaj-monitorimi`; test project: `demo-handikos-ferizaj` only.

Production owner is `monitorimihandikos@gmail.com`. Publish the frontend in `monitorimi-handikos/monitorimi-handikos.github.io` using GitHub Pages. Firebase rules must be deployed separately and must never grant anonymous or unrestricted authenticated access.

Use the Albanian interface and preserve all diacritics. Keep the static application compatible with GitHub Pages under its repository subpath. No frontend build is required.

Equipment movement quantities must update atomically with their event and audit entries. Preserve chronological events and membership renewal history for historical reports. Use record versions to prevent overwriting concurrent edits. Never seed production with demo or test records.

Run `npm test` for calculations. Changes to `data.js` or `firestore.rules` need emulator verification. The browser test intercepts `data.js` to inject a test identity in its isolated browser only; keep that injection compatible when changing the module. Production must never contain a test login.

Do not commit records, PDFs, backups, debug logs, access tokens, service-account credentials, or browser-session state. `firebase-config.js` is public client configuration.

Branding follows the official Handikos sites: use the checked-in official logos, blue/cyan palette and local Montserrat/Karla fonts. Keep the Albanian HTML, PDF and DOCX user guides in sync using build-guide.py. Main URL: https://monitorimi-handikos.github.io/.
