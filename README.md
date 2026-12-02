# CricOverlay — GitHub + Netlify Free

This package is a Netlify-targeted backend conversion of the supplied **CricOverlay-Admin-No-Popup (1).zip**, not of the later Hardening or Quality Payment archives. Original home, admin, scoring, and overlay layouts and artwork are retained. New frontend clients call `/.netlify/functions/app` directly. The legacy `/api/app.php` rewrite is retained for cached older clients. No PHP server, Supabase, MySQL, or paid domain is required for this setup.

## 1. GitHub

1. Extract the ZIP. Upload the contents of its root to a new **private** GitHub repository named `cricoverlay` (including `public`, `server`, `netlify`, `tests`, `netlify.toml`, `package.json`). Do not upload the ZIP itself or nest the project inside another directory.
2. Commit to `main`. Never commit production passwords, exported data or environment files.

## 2. Netlify

1. Sign in at https://app.netlify.com/ with GitHub and choose **Add new project / Import an existing project**. Choose the repository and `main`.
2. Use the repository root as base directory (blank), `npm test` as build command, and `public` as publish directory. The functions directory is `netlify/functions`, configured in `netlify.toml`. Node 22 is selected automatically by the config. Use a Git-based build; a drag-and-drop static publish is not sufficient for functions.
3. In Project configuration → Environment variables add these two variables, available to Functions in the production context:
   - `CRIC_ADMIN_EMAIL`: your own admin email (e.g. admin@example.com, replace with actual email).
   - `CRIC_ADMIN_PASSWORD`: your own strong, unique initial password, 12–72 bytes. Do not use the test password or share it in chat or source code.
4. Deploy/redeploy. Netlify installs `@netlify/blobs` via npm; the site-level store is initialized automatically by the function. Do not create a separate database unless you later choose to migrate.
5. Open `https://YOUR-SITE.netlify.app/admin.html` and sign in with those environment values. The first successful admin sign-in securely hashes the password into the site's data store. Change the password from Settings, and keep the environment email reserved. After initialization, remove the initial `CRIC_ADMIN_PASSWORD` variable, redeploy, and verify the new password. Losing the password requires a recovery procedure; automated reset is not implemented.
6. Scorers can sign up and log in immediately. In Admin → Users, select the user’s overlay theme, enter activation days and click Activate / Extend. Each selected theme has an independent expiry. Copy its link under Themes. Stop Overlay or expiry blocks viewing and copying while the scorer can still log in. Purchase records are separate from timed activation.

## 3. Streaming software

OBS: Sources → + → Browser. vMix: Add Input → Web Browser. PRISM and CameraFi: use the web/browser overlay feature if available in the installed app/device version. Set 1920×1080 landscape, enable transparent background as supported, paste the full HTTPS overlay link. Test first with an ordinary browser on a different device and then in each encoder. The viewer polls every ~2 seconds during a score and ~5 seconds when no score is available. Stop unused overlay sources after each match to limit usage.

## 4. Data, limits and payment

- Accounts, sessions, catalog, theme grants, purchases, access dates, admin summaries and published live scores are stored in a private site-level Netlify Blob. Conditional writes with strong reads are used for concurrency; the complete site state has an application cap of 8 MB. This is not a normalized SQL database and is meant for a small local-cricket pilot. The backend is not a transactional multi-scorer scoring system.
- Full tournament, squad and ball history remains in the original frontend browser localStorage. Do not clear the scorer browser profile. On a different browser only published live score and admin summaries are shared; the entire match cannot be resumed from another device with this package. Old PHP data/accounts are NOT migrated. Make a backup and create fresh accounts. Export/restore private state manually using Netlify Blobs UI if needed; do not commit it to GitHub. Test recovery before relying on it.
- Theme payment verification remains manual; no bKash / SSLCommerz API and no recurring gateway. Manual complimentary grants record zero revenue. DLS is not added. The older original cricket-rule and UI limitations are not fixed by this hosting conversion.
- Netlify's credit-based Free plan has 300 credits per month with a hard cap. Web requests, compute, bandwidth, and production deploys consume credits. At a 2-second interval one active viewer makes approximately 1,800 requests per hour plus other traffic. Monitor account usage; the site can pause when credits run out. Existing legacy accounts may have different limits. No unlimited-live guarantee.

## 5. Verification

`npm test` runs automated tests with multiple assertions using an in-memory mock of Netlify Blobs' getWithMetadata and conditional setJSON behavior. Checks account and role separation, theme catalog, purchase approval, activation, independent GET score, restart with same store, admin summaries, ticket, video, theme, revocation, session invalidation, admin password change, duplicate signup concurrency and login rate limiting. JS syntax checked using Node. A local Node server test harness is included (`node tests/local-server.mjs`); it uses throwaway in-memory state and fixed fake credentials for local testing only. Never deploy it.

**Not verified:** actual Netlify npm install/bundling, runtime Blobs behavior, public deployment, end-to-end UI in a browser (the container's browser navigation was blocked), real OBS/vMix/PRISM/CameraFi. The environment cannot reach the npm registry, so no package lock was created. The Netlify build must install the dependency and run tests before publishing. This is a deployment candidate, not an audited production-ready release. Do not use a real broadcast without the manual smoke test after deployment.

## 6. Signup JSON error fix (v1.0.1)

If the browser says `Unexpected token '<'`, it received HTML instead of JSON. This can happen if the function is missing, a redirect points at an HTML page, or a platform error returns HTML. This update removes the frontend dependency on the legacy PHP-shaped redirect and adds readable error messages.

- Replace the repository contents with this ZIP's root contents, preserving the same Netlify site and environment variables. Commit all changes, including `netlify/functions/app.mjs`, `server/core.mjs`, `package.json`, `netlify.toml`, `public` and `tests`. Do not upload only `public` or use a static drag-and-drop deployment.
- In Netlify check the latest production deploy succeeded and the `app` function is listed. Use base directory blank, build command `npm test`, publish directory `public`, functions directory `netlify/functions`. If needed use Deploys → Trigger deploy → Clear cache and deploy site (wording may vary).
- Open `https://YOUR-SITE.netlify.app/.netlify/functions/app?health=1`. Expected HTTP 200 JSON: `{"ok":true,"service":"CricOverlay API","storage":"reachable","adminConfigured":true}`. This checks a storage read and admin email presence, not storage writes or admin password validity. A 404 or HTML response means the function is not reachable; check deployment logs and function configuration. A JSON 503 with adminConfigured false means set CRIC_ADMIN_EMAIL in the Functions environment and redeploy. A storage error means inspect the function logs. Never share credentials.
- Set `CRIC_ADMIN_EMAIL` and `CRIC_ADMIN_PASSWORD` (initial admin password, at least 12 characters and at most 72 bytes) in Netlify Functions environment. Keep the same email and existing site. Do not reset or delete the Blob store. The initial password is not needed after admin creation.
- After successful deploy, hard refresh Ctrl+F5 and create a fresh test user, log in, then verify the user in admin. Test a separate overlay viewer before a match.

Local tests: Node tests pass, including mocked HTML 200/404/502, malformed JSON, network failure, health status and signup/login/permission flows. The local HTTP harness also supports the direct endpoint. Actual Netlify deployment, real Blobs and encoder testing remain unverified.

Public scorer signup works before administrator setup. For initial admin setup choose an email not already registered to a scorer. The setup health check can return 503 until the administrator email is configured, even while signup works.
