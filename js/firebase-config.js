/**
 * SchoolCheck India — Firebase Configuration
 * -------------------------------------------------------------------------
 * Out of the box, USE_FIREBASE is set to `false` so the portal runs
 * with bundled Delhi snapshots and browser-local demo edits and reports.
 *
 * To connect your live Firebase project (Firestore + Firebase Auth):
 *  1. Create a project at https://console.firebase.google.com
 *  2. Enable Firestore Database and Authentication (Email/Password).
 *  3. Paste your web app firebaseConfig values below.
 *  4. Deploy `firestore.rules` to your Firestore database.
 *  5. Set `USE_FIREBASE: true`.
 */

window.SCHOOLCHECK_CONFIG = {
  USE_FIREBASE: false,
  FIREBASE_VERSION: '10.12.2',
  firebaseConfig: {
    apiKey: 'YOUR_FIREBASE_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    storageBucket: 'YOUR_PROJECT_ID.appspot.com',
    messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
    appId: 'YOUR_APP_ID'
  },
  // Collection names in Firestore
  collections: {
    schools: 'schools',
    reports: 'reports',
    status: 'report_status',
    trash: 'school_trash',
    adminRoles: 'admin_roles'
  }
};

window.connectFirebase = async function (cfg) {
  const ver = cfg.FIREBASE_VERSION || '10.12.2';
  const [appMod, fsMod, authMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${ver}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${ver}/firebase-firestore.js`),
    import(`https://www.gstatic.com/firebasejs/${ver}/firebase-auth.js`)
  ]);
  const app = appMod.initializeApp(cfg.firebaseConfig);
  const db = fsMod.getFirestore(app);
  const auth = authMod.getAuth(app);
  const [schools, trash] = await Promise.all([
    fsMod.getDocs(fsMod.collection(db, cfg.collections.schools)),
    fsMod.getDocs(fsMod.collection(db, cfg.collections.trash)),
    auth.authStateReady()
  ]);
  return { db, auth, fsMod, authMod, collections: cfg.collections, schools, trash };
};
