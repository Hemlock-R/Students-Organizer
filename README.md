<!-- StudyDesk copyright 2026 RANSFORD VINDINOBA. all rights reserved -->

# StudyDesk

StudyDesk is a lightweight student organizer built with plain HTML, CSS, and JavaScript. It helps students organize course files, deadlines, weekly tasks, and class schedules.

## Features

- Organize course files in color-coded folders and subfolders.
- Upload and preview `.pptx` slides inside the app.
- Add deadlines and view them in the dashboard, alerts, and calendar.
- Track weekly tasks and recurring classes.
- Customize reminders, appearance, and dashboard widgets.
- Export and restore backups.
- Install as a progressive web app and use the cached app shell offline.

## Run locally

No build step or package installation is required.

1. Start a local web server from the project directory:

   ```sh
   python -m http.server 8000
   ```

2. Open [http://localhost:8000](http://localhost:8000) in a browser.

Service workers require HTTPS or a local development address such as `localhost`; opening `index.html` directly as a file will not enable offline support. For installation on a phone or another device, host the files over HTTPS.

## Data and backups

StudyDesk stores app settings, deadlines, folders, and uploaded files in the browser's IndexedDB storage. Clearing browser data can remove them, so export backups regularly.

- Individual uploads can be up to 200 MB.
- Backup exports include files up to 2 MB each. Larger files remain on the device and are not included in the backup.
- Backup files are plain JSON; store them somewhere private.
- Support Pass tokens, Pass Codes, and pass-related email fields are excluded from backups.
- A random installation ID is stored in localStorage and reused for Support Pass claim, restore, and refresh. The service limits a pass to three devices; clearing or changing this ID will not bypass that limit.
- Each checkout reference and its claim secret are saved together in localStorage for up to 24 hours, then deleted; they are never included in backups. Saved purchases can be checked individually from Support Pass without starting another payment. If checkout details are missing, do not pay again; contact Support Pass support to reconcile a successful payment.
- Imported backups are size-limited, validated, and ignore pass-related fields.

The browser API `await window.hasPass()` verifies the stored pass locally (including while offline). `await window.passInfo()` returns `{ active, plan, expiresAt }`, with `expiresAt` as an ISO date string or `null`. Use `await window.requirePass('feature name')` to open the Support Pass screen when needed; it returns `false` when no active pass is available. Listen for changes with `window.addEventListener('passchange', event => { ... })`.

## Offline support

The service worker caches the app page, stylesheet, and main script, then uses the network when available and the cache when offline. The PPTX preview engine is loaded only when first needed and then cached for offline use. The first visit must be online to install the service worker and cache the app shell.

PPTX files are rendered locally in the browser; StudyDesk blocks external media references embedded in presentations and applies limits while reading their contents. Rendering may differ from PowerPoint, and unsupported or damaged presentations can still be downloaded. Some optional features use network resources: Umami receives page usage, performance and error metrics, plus anonymous events for successful class and deadline saves, file additions and opens by broad type, deadline shares, installs, backup exports, and Support Pass activity. Custom event data is limited to broad file types and plan categories; it never includes names, emails, course or file names, codes, tokens, or user content. Mobile PDF previews can load PDF.js from a CDN when needed.

The bundled `@aiden0z/pptx-renderer` 1.4.0 and its license notices are in [`vendor/pptx-renderer/`](./vendor/pptx-renderer/).

## Security

The app applies a Content Security Policy for its current scripts, styles, previews, and feedback form. If you change the analytics or feedback provider, or configure a donor-information endpoint, update the policy in the `<head>` of `index.html` to allow that provider.

Render static sites receive response headers from the Render Dashboard. For additional protection, open your static site's **Headers** settings and add:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `frame-ancestors 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Strict-Transport-Security` | `max-age=31536000` |

Render's Content Security Policy header adds a framing restriction to the policy in the HTML. Keep HSTS only while the site is served over HTTPS.

## Configuration

Edit `APP_SETTINGS` and `APP_INFO` near the top of `script.js` to adjust reminder defaults, upload limits, contact details, and feedback. The app version is also defined in `APP_INFO`.
