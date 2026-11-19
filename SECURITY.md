# Security policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Report them privately through GitHub's [private vulnerability reporting](https://github.com/nidacademy/archdraw-studio/security/advisories/new), or contact Nid Academy through https://www.nidacademy.org.

Include what is affected, how to reproduce it and what an attacker could do. You will get an answer within a few working days.

## Supported versions

Only the latest release receives fixes.

| Version | Supported |
|---|---|
| 0.1.x | ✅ |

## How the app handles sensitive data

- **API keys** are stored in the browser's `localStorage` (or the Mac app's storage) under `archdraw_ai_settings_v1`. They are not part of backups and are sent only to the app's own `/api/ai/*` routes, which forward them to the selected provider over HTTPS.
- The optional server key `GEMINI_API_KEY` is read from `.env.local` on the server and never sent to the browser. The Mac app does not bundle `.env` files.
- **Boards and images** stay on the device (localStorage and IndexedDB). Nothing is uploaded except the description and options sent to the AI provider you choose.
- **Downloaded pictures** (`/api/ai/image`) are fetched over HTTPS only, must have an image content type and are limited to 6 MB.
- **Shape libraries** are installed only from `*.excalidraw.com` URLs.
- The **Mac app** runs its server on `127.0.0.1` only; its windows use context isolation and the sandbox, and outside links open in the default browser.
