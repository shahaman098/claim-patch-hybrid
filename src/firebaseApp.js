import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let initPromise;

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

export async function initFirebaseServices() {
  if (!configReady()) {
    throw new Error(
      "Firebase is not configured. Copy .env.example to .env.local and add your BuildHybridAI project keys.",
    );
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const app = initializeApp(firebaseConfig);

    const debugToken = import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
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

    const auth = getAuth(app);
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
    return { app, auth, db };
  })();

  return initPromise;
}

export async function logHybridRun(db, { route, inferenceSource, promptChars, summary }) {
  await addDoc(collection(db, "hybridRuns"), {
    route,
    inferenceSource: inferenceSource ?? "unknown",
    promptChars,
    summary: summary?.slice(0, 240) ?? "",
    at: serverTimestamp(),
  });
}