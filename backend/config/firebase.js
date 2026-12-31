/**
 * FILE PURPOSE:
 * Initializes the Firebase Admin SDK on the backend server for verifying
 * Firebase user authentication tokens.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported by `backend/middleware/auth.js` to authenticate protected API requests.
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin SDK if credentials present, or fallback mock token verifier
let firebaseAdmin = null;

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    firebaseAdmin = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log('[Firebase Admin] Initialized with Service Account');
  } else {
    console.log('[Firebase Admin] Running in local auth fallback mode (JWT support enabled)');
  }
} catch (err) {
  console.warn('[Firebase Admin] Initialization skipped/error:', err.message);
}

module.exports = firebaseAdmin;
