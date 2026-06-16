import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** Firebase is only initialized when env vars are configured */
const IS_CONFIGURED = Boolean(firebaseConfig.apiKey);

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

if (IS_CONFIGURED) {
  firebaseApp = initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);

  // In development, disable reCAPTCHA app verification so that
  // Firebase test phone numbers work in headless / preview browsers.
  // Real phone numbers still require a real browser with reCAPTCHA.
  if (import.meta.env.DEV) {
    firebaseAuth.settings.appVerificationDisabledForTesting = true;
  }
}

export { firebaseApp, firebaseAuth, IS_CONFIGURED };
