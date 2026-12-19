# SchoolCheck India

**SchoolCheck India** is a mobile-responsive, bilingual (English / हिन्दी) civic-tech transparency portal that helps parents in India verify a school's **State recognition**, **board affiliation**, **approved classes**, **legal & court disputes**, **POCSO / child safety disclosures**, and **official fee structure** in one place before taking admission.

---

## Key Features

- **Homepage & Smart Search**: Search by School Name, UDISE+ Code, Affiliation Number, Pincode, City, or Area with instant autocomplete, quick filter chips (`Board`, `Recognition Status`, `Safety Record`, `Level`), live registry stats, flagged-school Public Alert Banner, and a 3-step parent guide.
- **School Report Card (Profile Dashboard)**:
  - Color-coded Trust Score (0–100) and semantic badges (`Emerald` Verified, `Amber` Pending/Warning, `Crimson` Expired/Alert).
  - Recognition & Registration Status with expiry alerts and unapproved-class warning banners.
  - Legal & Court Case Tracker (Fee Disputes, Land/Affiliation Issues, Regulatory Violations).
  - **Child Safety & POCSO Record**: Dedicated compliance tab featuring POCSO/safety disclosures, mandatory checklist (`CCTV`, `Police Verification`, `Fire NOC`, `Building Safety`, `Female Bus Attendant`, `POSH/Child Protection Committee`), and official legal disclaimer.
  - **Fee & Academic Transparency**: Annual fee breakdown (Tuition, Development, Transport, Books/Uniform policy), Student-Teacher Ratio, and Board Results.
  - Print / Save as PDF support and shareable deep-links (`#school/<id>`).
- **Compare Schools Tool**: Side-by-side comparison of up to 3 schools covering recognition, affiliation, POCSO safety, checklist score, fees, academic ratio, and pincode-based distance estimates.
- **Parent Tip-Off / Issue Report Form**: Submit unverified admissions, hidden fees, unapproved classes, or safety concerns with optional anonymity, file/image attachment preview, generated Tracking ID (`SC-IND-2026-XXXX`), and live status lookup.
- **Role-Based Admin / Verification Panel**:
  - Manage schools (Add, Edit, Delete for Admin role).
  - Log verified Legal/Court & POCSO case updates (instantly reflected on public Report Cards).
  - Review Parent Tip-Off Queue (Verify & Publish Tip directly onto school profile, Hold, or Reject with officer notes).
  - Export JSON backup & Reset demo dataset.
- **English / हिन्दी Toggle**: Instant bilingual interface switch.

---

## Instant Local Preview

No build step is required. Open with any local static server (recommended for clean ES modules / Firebase support):

```powershell
# Using Python (if installed)
cd "e:\download\DELHI SCHOOL"
python -m http.server 8080
```

Then visit `http://localhost:8080`.

### Demo Admin Credentials (Local Demo Mode)

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Admin** | `admin@schoolcheck.gov.in` | `Verify@2026` | Full CRUD, Delete schools, Case log, Review tip-offs |
| **Reviewer** | `reviewer@schoolcheck.gov.in` | `Review@2026` | Edit records, Case log, Review tip-offs |

*(One-click demo sign-in buttons are shown on the login screen when Firebase is not enabled.)*

---

## Connecting Live Firebase (Firestore + Auth)

1. Create a project at [Firebase Console](https://console.firebase.google.com).
2. Enable **Firestore Database** and **Authentication → Email/Password**.
3. Copy your Web App `firebaseConfig` into `js/firebase-config.js` and set:
   ```js
   USE_FIREBASE: true
   ```
4. Deploy the included security rules (`firestore.rules`) to Firestore.
5. In Firestore, create a document in `admin_roles/{userUid}` with `{ role: "admin" }` (or `"reviewer"`) for each authorized officer account.
6. On first launch against an empty Firestore `schools` collection, the app automatically seeds the 8 sample school profiles.

---

## Project Structure

```text
├── index.html               # App shell, navigation, Tailwind theme, modals & footer
├── css/styles.css           # Civic-tech custom styling & print-friendly Report Card rules
├── firestore.rules          # Production-ready role-based Firestore Security Rules
└── js/
    ├── firebase-config.js   # Firebase v10 config & Local Demo / Live toggle
    ├── i18n.js              # English & हिन्दी translation dictionary
    ├── data.js              # 8 realistic Indian sample schools + 3 parent reports
    ├── ui-helpers.js        # Trust score, badges, formatters, toast & modal utilities
    ├── store.js             # Unified Firestore + Auth data layer with localStorage fallback
    ├── app.js               # SPA hash router, state manager & event delegation
    └── views/
        ├── home.js          # Homepage, alert banner, smart search & filter registry
        ├── profile.js       # School Report Card dashboard (tabbed)
        ├── compare.js       # Side-by-side 3-school comparison matrix
        ├── report.js        # Parent Tip-Off form + Tracking ID lookup
        └── admin.js         # Role-based Admin & Verification Officer dashboard
```

---

## Sample Dataset Disclaimer

All school names, registration numbers, court filings, and POCSO inquiry entries pre-populated in `js/data.js` are **realistic fictional demonstration records** created strictly to showcase verification workflows and edge cases. Replace them with verified public government disclosures before production launch.
