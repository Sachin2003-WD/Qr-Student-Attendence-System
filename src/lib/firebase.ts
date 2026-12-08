/**
 * Firebase configuration for Attendrix.
 * Used exclusively for Cloud Firestore real-time academic hierarchy
 * (departments, academic years, semesters, sections, batches, and mentor assignments).
 * Authentication & authorization are handled strictly by the Spring Boot JWT backend.
 */
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { getAuth, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyMentorMatrixDemoApiKey2026",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mentor-matrix-academic.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mentor-matrix-academic",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mentor-matrix-academic.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "102938475612",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:102938475612:web:abcdef1234567890",
};

// Initialize Firebase App singleton safely
export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore with robust local caching
let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  dbInstance = getFirestore(app);
}

export const db: Firestore = dbInstance;
export const auth: Auth = getAuth(app);
