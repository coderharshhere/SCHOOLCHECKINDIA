# SchoolCheck India

SchoolCheck India helps parents search and compare Delhi schools, inspect public records and rate their experience. It is an independent directory. Check current recognition, affiliation, fees and safety disclosures with the relevant authority.

The bundled **19 December 2026** snapshot has 6,338 Delhi DoE rows and 2,256 CBSE SARAS rows. Of the CBSE entries, 748 are matched and 1,508 appear separately. The result is **7,846 directory profiles**. Unmatched entries may refer to the same campus. The public records snapshot is dated **20 December 2026**. An unknown field says nothing about safety or wrongdoing.

## Madhya Pradesh directory and school photos

[MP private schools](https://coderharshhere.github.io/SCHOOLCHECKINDIA/mp.html) covers 55 districts and defaults to the 28,583 operational private records in the 2026–27 UDISE+ extract. A separate state-aided filter shows another 489 entries. Search by district, block, UDISE code, name, PIN or village. Use highest class to group schools, or class offered to include schools serving that grade. CSV downloads include the full filtered result across pages. See [source, attribution and licence](data/mp/SOURCES.md). The existing 1,766 MP CBSE affiliation records stay separate to avoid assuming that affiliation and UDISE identifiers describe distinct campuses.

Open a school and choose **View or upload school photos** or use the [photo picker](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/?view=photos). A signed-in contributor can send up to six photos per 24 hours after agreeing to the undertaking and public display. Choose only a building or empty facility. Avoid faces, pupils, private details and vehicle plates. The browser resizes and converts the photo to JPEG. The service strips metadata segments, checks size and structure, and stores the photo privately for owner review. These checks cannot determine what is visible or establish rights to the image. Inspect every full-size image and caption before approval.

**Super Admin → Pending photos** approves or rejects submissions. **Published photos** removes a public image. Only approved photos appear on the public gallery API (`/api/photos?school=udise-23010800503`). The photo queue is separate from public document submissions. Run the additive migrations in order. The hosted source also needs the six data parts and SOURCES.md under `portal/data/mp/` for its school picker.

## Production

The [public directory](https://coderharshhere.github.io/SCHOOLCHECKINDIA/) reads the [community service](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/) without credentials. GitHub Pages serves the directory snapshot. The separate service hosts accounts, shared ratings, school edits, public documents, votes and private cases. You can browse both anonymously. When the service is unavailable, the directory remains searchable and shows snapshot data. Previous local edits and private reports are never uploaded.

- [Add a record](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/?view=submit) after signing in with ChatGPT. Choose **Private concern** for sensitive or child safety matters. Only the submitting account and the owner can read those reports. Signing in and contributing creates a member record. Contributors' email addresses are available to the owner.
- Public submissions appear immediately after the author accepts the undertaking and confirms publication. The author is responsible for redacting the text, image, PDF and metadata. The service checks signatures, media types and size (3 MiB), rejects some active PDF features and uses random, private object keys. It does not perform antivirus scans, OCR or reliable identity redaction. Treat files as untrusted. Use the report link for privacy concerns.
- Public support counts once per eligible account. Changes replace the current vote. Authors, the owner and approved school representatives cannot vote on their own cases. Blocked voters are excluded. A live tally of at least three votes and at least two-thirds support lists a community item on a profile. Falling below that threshold removes it from the supported section. Community opinions do not change official recognition, legal records or safety scores. Separate accounts are not proof of distinct people.
- [School Helper](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/?view=helper) takes a private authorisation letter. The owner should confirm the letter using an independently obtained school contact before granting access. Approved representatives can object on their school's records. A public response stops voting and marks the allegation unproven pending review.
- [Super Admin](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/?view=admin) can accept, reject or hide records, verify representatives, block or unblock contributors and edit schools. A decision reason is mandatory. Rejected items remain labelled in the public history unless hidden. Hide sensitive or unlawful uploads promptly. Blocking stops contributions and excludes votes. It does not automatically delete posts or files. Review activity, private reports and flagged items regularly.
- Each account can update or remove its 1–5 star rating for a school. Ratings are independent of the document vote. Neither is a government determination.

### Publishing school news

Readers can browse [Latest News](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/news) without signing in. The homepage and linked school profiles show up to three recent posts using `GET /api/news?limit=3`, with optional `school`, `kind`, `q` and zero-based `page` filters.

1. Sign in with the site owner's ChatGPT account. Open **Super Admin → Write a post** or the [editor](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/news/write).
2. Pick **News** or **Article** and a topic. Enter a headline and the story in Hindi or English. Start a line with `## ` for a subheading. A summary, author name, source URL, directory school and JPG or PNG cover up to 3 MB are optional. Remove personal details, identifying information about children and image metadata before uploading.
3. **Save draft** keeps changes private. **Preview** opens an unsaved preview. **Publish** makes the post and cover visible to everyone. Use **Copy link** on the public article to share it.
4. Open [Manage posts](https://schoolcheck-india-records.outerraspberry2.chatgpt.site/news/manage) to edit. Saving a new draft leaves the previous public version unchanged until **Publish changes**. **Unpublish** removes the public version and keeps the last saved draft.

### Hosting and operation

The Worker in `community/` relies on the Sites authentication boundary. Only run it behind the trusted dispatch layer that supplies the account ID and email. Never expose it on an origin where callers can set these headers. Bind D1 as `DB`, R2 as `BUCKET` and the owner's sign-in email as the server-only secret `PORTAL_OWNER_EMAIL`. No client password, local storage value or posted role authorises an administrator. Protect the owner account with MFA and review permissions when ownership changes.

Run `cd community && node build.mjs` to generate the Worker from the directory. The hosted source uses the same files with an adjacent `portal/` copy of the directory shell, CSS and JS. Deploy the generated ES module with the schema migrations under `community/drizzle/`. Keep both deployments in sync after changes, including school data changes. The site URL is configured in `js/community.js` and the directory navigation. Restrict anonymous cross-origin reads to the configured directory origin. All writes use same-origin multipart POST and the X-SchoolCheck header.

Public Worker routes include `/api/health`, `/api/schools`, `/api/schools/{id}`, `/api/schools/{id}/records` (snapshot only), `/api/changes`, `/api/ratings` and `/api/list?school=dl-1001153`. Add `&profile=1` for supported, accepted and disputed posts. Page numbers start at zero. Public responses exclude proof documents, account IDs and private reports. Account actions are implemented in `community/service.mjs`. Monitor abuse, establish retention and removal procedures and review privacy obligations before soliciting sensitive evidence.

## Start the local directory

Use Node.js 22.13+ with built-in SQLite (Node 24 recommended). From the repository root run

```sh
npm start
```

Open [the directory](http://127.0.0.1:8080/) or [a school profile](http://127.0.0.1:8080/#school/dl-1001153). The server has no npm runtime dependencies. Tailwind, Lucide and fonts load from CDNs. The directory and rating API use local data.

| Hosting | Ratings | Directory | Admin and parent reports |
| --- | --- | --- | --- |
| Node server | Shared SQLite averages and counts | Bundled search and HTTP API | Hosted service links only |
| Local static preview | Private to the current browser | Bundled search | Hosted service links only |

For static previews, `python -m http.server 8080` also works. Keep any SQLite database outside the static document root. To publish shared ratings, run **one Node instance with persistent disk**, set `HOST` and `PORT` as required by the host, and serve the site root and `/api` together over HTTPS. Defaults are `127.0.0.1` and `8080`. Set `RATINGS_DB` to an absolute file on the persistent volume. Otherwise the server stores votes in `~/.schoolcheck-india/ratings.sqlite`. Restart after updating the bundled files. Back up the database using a SQLite-aware backup tool.

## Parent features

- Search by school name, DoE ID, UDISE+ code, CBSE affiliation or school code, area and PIN. Both the report and comparison pickers search the full directory and display a limited set of matches at a time.
- Select **Rate school** or open a report card. Choose 1–5 stars, save, change or remove your vote. Ratings appear on results, school profiles and comparisons. Use the rating sort to put rated schools first. Community opinions never change the verification progress or trust score.
- Compare up to three schools. Selections persist in the browser. Distances use a mapped PIN reference point and school coordinates. They are straight-line distances. Missing or questionable coordinates show as unavailable.
- Check the [UDISE+ directory](https://kys.udiseplus.gov.in/) or [CBSE SARAS](https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport) directly for current information. These links open official lookup pages. This project does not automatically refresh government records.

## Local Node HTTP API

The server reads the repository snapshot independently of browser edits or hosted edits. School-linked records include fee orders, CBSE history and register matches only. The anonymised child-safety dataset stays separate. The API never serves private reports, staff accounts or voter identifiers.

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

## Tests and source files

```sh
npm test
```

The Node tests use a temporary database, render views with the real snapshots, and exercise the Worker with local SQLite and an in-memory object store. They do not send production data. The optional browser test in `tests/browser.cjs` uses Playwright with Chromium.

The original workbooks, JSON exports and conversion scripts remain under `data/` and `scripts/`. Fictional examples in `js/data.js` are excluded from the live page. The legacy Firestore rules are unused. Keep the Google verification file at its current URL while Search Console ownership is needed.
