# Security & Privacy Policy

**MotoLog** is designed **local-first** — there is no central MotoLog backend storing your vehicle records, odometer history, documents, or receipts.

## Data Storage & Privacy

- All fuel logs, service records, receipts, documents (Insurance, RC, PUC, License), transport logs, ownership/RTO events, and routes are stored locally inside your browser's `localStorage`.
- If you enable **Google Drive Sync**, MotoLog uses client-side Google Identity Services (OAuth 2.0) with the `drive.file` scope to read and write only its own `motolog-data.json` file in your personal Google Drive.
- MotoLog never sends your garage data to third-party analytics servers.

## Reporting a Vulnerability

If you discover a security vulnerability (for example, XSS in the PDF Passport generator, unsafe file handling, or an OAuth issue), please **do not** open a public issue with exploit details.

Instead, report it privately via GitHub Security Advisories on the repository (**Security → Report a vulnerability**), or contact the maintainer directly through the repository profile.

Please include:
- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Affected file(s) if known
