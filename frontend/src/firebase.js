/**
 * FILE PURPOSE:
 * Initializes Firebase Web Client SDK for client-side authentication.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported by `frontend/src/context/AuthContext.jsx` for web client authentication logic.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// Firebase configuration (Using environment variables or mock demo config)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "FictionalLocalDemoKeyNotForRealService",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "preview.invalid",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "hostelhub-local-demo",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "preview.invalid",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:abcdef123456"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export default app;
