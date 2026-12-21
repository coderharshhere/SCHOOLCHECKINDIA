# SchoolCheck India

SchoolCheck India helps parents search and compare Delhi schools, inspect public records and rate their experience. It is an independent directory. Check current recognition, affiliation, fees and safety disclosures with the relevant authority.

The bundled **19 December 2026** snapshot has 6,338 Delhi DoE rows and 2,256 CBSE SARAS rows. Of the CBSE entries, 748 are matched and 1,508 appear separately. The result is **7,846 directory profiles**. Unmatched entries may refer to the same campus. The public records snapshot is dated **20 December 2026**. An unknown field says nothing about safety or wrongdoing.

## Start the portal

Use Node.js 22.13+ with built-in SQLite (Node 24 recommended). From the repository root run

```sh
npm start
```

Open [the directory](http://127.0.0.1:8080/) or [a school profile](http://127.0.0.1:8080/#school/dl-1001153). The server has no npm runtime dependencies. Tailwind, Lucide and fonts load from CDNs. The directory and rating API use local data.

| Hosting | Ratings | Directory | Admin and parent reports |
| --- | --- | --- | --- |
| Node server | Shared SQLite averages and counts | Bundled search and HTTP API | Browser demo by default, optional Firebase |
| Static hosting including GitHub Pages | Private to the current browser | Bundled search | Browser demo by default, optional Firebase |

For static previews, `python -m http.server 8080` also works. Keep any SQLite database outside the static document root. To publish shared ratings, run **one Node instance with persistent disk**, set `HOST` and `PORT` as required by the host, and serve the site root and `/api` together over HTTPS. Defaults are `127.0.0.1` and `8080`. Set `RATINGS_DB` to an absolute file on the persistent volume. Otherwise the server stores votes in `~/.schoolcheck-india/ratings.sqlite`. Restart after updating the bundled files. Back up the database using a SQLite-aware backup tool.

## Parent features

- Search by school name, DoE ID, UDISE+ code, CBSE affiliation or school code, area and PIN. Both the report and comparison pickers search the full directory and display a limited set of matches at a time.
- Select **Rate school** or open a report card. Choose 1–5 stars, save, change or remove your vote. Ratings appear on results, school profiles and comparisons. Use the rating sort to put rated schools first. Community opinions never change the verification progress or trust score.
- Compare up to three schools. Selections persist in the browser. Distances use a mapped PIN reference point and school coordinates. They are straight-line distances. Missing or questionable coordinates show as unavailable.
- Check the [UDISE+ directory](https://kys.udiseplus.gov.in/) or [CBSE SARAS](https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport) directly for current information. These links open official lookup pages. This project does not automatically refresh government records.

## HTTP API

The server reads the repository snapshot independently of browser edits or Firebase overlays. School-linked records include fee orders, CBSE history and register matches only. The anonymised child-safety dataset stays separate. The API never serves private reports, staff accounts or voter identifiers.

| Method and path | Result |
| --- | --- |
| `GET /api/health` | Snapshot date and profile count |
| `GET /api/schools?q=dwarka&limit=24&offset=0` | Matching schools, total and pagination. Limit 1–100 |
| `GET /api/schools/dl-1001153` | School details from the snapshot |
| `GET /api/schools/dl-1001161/records` | School-linked public records with their snapshot date |
| `GET /api/ratings` | Rated schools with star total, count and this browser’s vote. Sets a browser cookie |
| `PUT /api/schools/dl-1001153/rating` | Save or replace a vote with a JSON body such as `{"stars":4}` |
| `DELETE /api/schools/dl-1001153/rating` | Remove the current browser’s vote |

Use the cookie from `GET /api/ratings` and send `X-SchoolCheck: rating` for changes. PUT also requires `Content-Type: application/json`. Writes are limited to 60 per minute per direct connection address. If a reverse proxy fronts the server, requests may share the proxy’s budget. Configure appropriate limits at the proxy.

The shared server identifies a browser with a random HttpOnly, SameSite cookie lasting up to one year. It stores a hash of that token with each vote. Clearing cookies, using another browser or cookie expiry creates a separate identity and loses control over the old vote. Counts are **browser votes**, with no parent identity verification. Only bundled school IDs accept shared votes. Static votes remain on the device and are never uploaded automatically. Reload to see other browsers’ latest votes.

## Firebase reporting and staff setup

The default `USE_FIREBASE: false` is a **local demonstration**. Demo staff credentials appear on the login screen. Reports and edits stay in browser storage and are accessible to others using that browser. Use fictional test details only. No officer receives these reports.

1. Create or choose a Firebase project. Enable Firestore and email/password authentication.
2. Register the web app, add the hosting domain and copy its public web configuration into `js/firebase-config.js`. Keep service-account keys and private credentials out of this repository.
3. Review and deploy `firestore.rules` to this project's database. Keep the configured collection names aligned with the rules.
4. Create staff users in Firebase Auth and set `admin_roles/{uid}` to `{"role":"admin"}` or `{"role":"reviewer"}` through a trusted admin tool. Missing roles are denied.
5. Set `USE_FIREBASE: true`, restart the server or republish static assets, and test with non-sensitive data in a staging project. Confirm public users cannot list receipts, read reports, or write school records. Verify an officer can review a new report and the original ID shows only the updated status.

Firebase adds staff edits and custom profiles in `schools` and reversible trash markers in `school_trash`. A connection failure leaves directory browsing available and disables live reports and sign-in. Browser demo credentials and edits are ignored in live mode.

New submissions write a private `reports` document and a status-only `report_status` receipt together. Keep the randomly generated tracking ID private. Old four-digit Firebase tickets stay in the staff queue without public lookup. Staff notes and original reports remain private. Reviewers can write a separate public summary for eligible verified reports. Never include personal details or tracking IDs. Child safety reports cannot publish summaries through the review queue. Redact attachments before submitting them. The Firebase form accepts JPG, PNG and PDF up to 600 KB to fit an encoded attachment in a report document. The local demo accepts up to 5 MB if browser storage permits.

## Tests and source files

```sh
npm test
```

The Node tests start an ephemeral HTTP server, use a temporary database, render views with the real snapshots and simulate the Firebase interface. They do not contact Firebase or deploy its rules.

For the optional desktop and mobile interaction test, install Playwright and Chromium in a development environment and run

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. The browser test blocks third-party assets so it can check core interactions without a CDN connection.

The SPA entry points are `index.html` and `js/app.js`. See `js/store.js` for the directory and Firebase data layer, `js/ratings.js` for voting, and `server.mjs` for the optional HTTP API. The original workbooks, JSON exports, and conversion scripts remain under `data/` and `scripts/`. The legacy fictional examples in `js/data.js` are excluded from the live page.
