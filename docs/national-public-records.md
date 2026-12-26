# National public records — initial reviewed release, 26 December 2026

This is a partial, dated public-source index, **not** a database of all Indian FIRs or a measure of criminality or school safety. It uses source events, not unique school or case totals.

- 483 CBSE SARAS domestic register rows (419 “Disaffiliated”, 64 “Closed”; source 506, excluding 22 overseas and one TEST SCHOOL DEMO row). The register is an affiliation snapshot, not police history and does not establish why a school closed.
- 55 dated CBSE administrative entries (March 2024 announcement, November 2024 lists, December 2025 minutes). Some describe the same school at different times or overlap legacy Delhi/MP records.
- 7 court-linked criminal records, 1 civil judgment and 12 reports of FIRs or investigations (some grouped, some referencing multiple schools).
- 30 states/UTs have entries in this release. The record filter lists all 36, with zero meaning no entry in this data, not no proceedings.
- News reports are secondary evidence, not certified FIR copies. Original documents, court case numbers, dates and case outcomes are included only when verified. Bail is not acquittal; a quashed case is labelled as quashed. A refusal to quash is not a conviction.
- School profile links require an explicit CBSE affiliation number, exact state and CBSE board. No guessed name matches, no risk scores based on historical or reported cases.
- Existing anonymised Delhi safety section is retained. Do not add names, images, case numbers or links that could identify a child victim. Do not upload raw sensitive FIRs or confidential records.

## Updating

The public register source is https://saras.cbse.gov.in/saras/AffiliatedList/ListOfSchdirReportNew?ID1=D . The source date and exclusions are stored in `js/national-saras-register.js`. Keep the official affiliation number and state fields; never infer an allegation from an administrative listing.

Curated entries live in `js/national-public-records-data.js`. Add a source-backed record with stable unique id, state code, institutional names, district/campus, exact date (or month where day is not known), category, authority, source and latest verified outcome. Review subsequent orders and school responses before publication; group related FIRs without inflating counts. Categories are regulatory, criminal-court, civil-court and fir-reported. For new sources do not automatically match by school name; only explicit issuer IDs may attach to profiles. Corrections go through the existing community report route.

Run `node scripts/test-national-records.cjs` following changes.
