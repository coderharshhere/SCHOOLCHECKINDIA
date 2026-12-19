/**
 * SchoolCheck India — Firebase Configuration
 * -------------------------------------------------------------------------
 * Out of the box, USE_FIREBASE is set to `false` so the portal runs
 * immediately with realistic sample data persisted in browser localStorage.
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
    adminRoles: 'admin_roles'
  }
};
