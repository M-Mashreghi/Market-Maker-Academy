# Security policy

Market Maker Academy is a static, browser-only learning game. It has no server, no accounts, no payments and no connection to any broker or real market, so there are no user credentials or server data to protect. Its security work is about the code that runs in your browser and the files you choose to import.

## Reporting a vulnerability

Please do not put exploit details in a public issue. If the repository's "Report a vulnerability" button (GitHub private vulnerability reporting) is available on the Security tab, use it. Otherwise open an issue titled "Security contact request" with no details, and the maintainer will reply with a private way to send them.

Useful reports include: a crafted run file, backup, scenario or challenge link that runs code, changes the page outside its own text, crashes or freezes the app, or reveals hidden market information before the debrief; a way the app sends data off the device; or a dependency with a known vulnerability that affects the shipped page.

There is no bug bounty. This is a volunteer, open-source project.

## What is in place

Details and the audit are in [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md).

- Imported files and links are data only: bounded, schema-checked, never executed.
- No raw HTML is written into the page; lesson markup is parsed into plain React elements.
- A strict content security policy ships in the built page.
- No network requests carry your data; the app has no server.
- The lockfile pins every dependency with an integrity hash; `npm run audit:deps` and the manual "Dependency audit" workflow report known vulnerabilities.
