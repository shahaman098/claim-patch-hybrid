import { getApp, getApps, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { connectAuthEmulator, getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const useLocalEmulators = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === "1";

let initPromise;
let appCheckInitialized = false;

function configReady() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  );
}

export function isFirebaseConfigured() {
  return configReady();
}

export function initializeFirebaseApp() {
  if (!configReady()) {
    throw new Error(
      "Firebase is not configured. Copy .env.example to .env.local and add your BuildHybridAI project keys.",
    );
  }
  if (useLocalEmulators && !firebaseConfig.projectId.startsWith("demo-")) {
    throw new Error("Firebase emulators require a demo- project ID.");
  }
  const app = getApps().some((candidate) => candidate.name === "[DEFAULT]")
    ? getApp()
    : initializeApp(firebaseConfig);
  if (!appCheckInitialized && !useLocalEmulators) {
    const debugToken = import.meta.env.DEV ? import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN : undefined;
    if (debugToken) {
      // eslint-disable-next-line no-undef
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }

    const siteKey = import.meta.env.VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY;
    if (siteKey) {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
    appCheckInitialized = true;
  }
  return app;
}

export async function initFirebaseServices() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const app = initializeFirebaseApp();
    const auth = getAuth(app);
    if (useLocalEmulators && !auth.emulatorConfig) {
      connectAuthEmulator(auth, "http://127.0.0.1:9199");
    }
    await new Promise((resolve, reject) => {
      const unsub = onAuthStateChanged(
        auth,
        async (user) => {
          unsub();
          if (user) resolve(user);
          else {
            try {
              await signInAnonymously(auth);
              resolve(auth.currentUser);
            } catch (e) {
              reject(e);
            }
          }
        },
        reject,
      );
    });

    const db = getFirestore(app);
    if (useLocalEmulators) connectFirestoreEmulator(db, "127.0.0.1", 9180);
    return { app, auth, db };
  })().catch((error) => {
    initPromise = undefined;
    throw error;
  });

  return initPromise;
}

export async function logHybridRun(db, { route, inferenceSource, promptChars }) {
  await addDoc(collection(db, "hybridRuns"), {
    route,
    inferenceSource: inferenceSource ?? "unknown",
    promptChars,
    at: serverTimestamp(),
  });
}
