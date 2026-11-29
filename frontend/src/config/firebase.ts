import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from "firebase/app-check";
import { browserLocalPersistence, getAuth, setPersistence } from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

/**
 * Configuration Firebase — projet « life-trace-4291d ».
 *
 * Les valeurs viennent de `.env` (voir `.env.example`). Les valeurs par défaut
 * ci-dessous sont celles du projet : une clé API web Firebase n'est pas un secret
 * (la sécurité repose sur les règles Firestore, App Check et les domaines autorisés),
 * ce qui permet au projet de démarrer sans configuration supplémentaire.
 */
const env = import.meta.env;

const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyBVyNsJ2OJ46SsDKkerhwILCTxKd8LVFnM",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "life-trace-4291d.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "life-trace-4291d",
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || "life-trace-4291d.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "69689769481",
  appId: env.VITE_FIREBASE_APP_ID || "1:69689769481:web:33308f8b60329ae51b82d8",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-1CEB222NT7",
};

// Une seule instance, même avec le rechargement à chaud (HMR) de Vite.
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

/**
 * App Check — doit être initialisé AVANT tout appel à Firebase AI Logic,
 * Firestore ou Auth pour que le jeton soit attaché à chaque requête.
 * - En développement : jeton de débogage (affiché dans la console du navigateur,
 *   à enregistrer dans Firebase Console > App Check > Gérer les jetons de débogage).
 * - Désactivable avec VITE_APPCHECK_ENABLED=false.
 */
const RECAPTCHA_SITE_KEY =
  env.VITE_RECAPTCHA_SITE_KEY || "6LeYJjYuAAAAAA0UePzr0dKQzBsTzcKD7S8bMgmA";
const APPCHECK_ENABLED = env.VITE_APPCHECK_ENABLED !== "false";

function setupAppCheck(): AppCheck | null {
  if (!APPCHECK_ENABLED || !RECAPTCHA_SITE_KEY) return null;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    console.info("[Life Trace] Hors-ligne : initialisation App Check / reCAPTCHA différée.");
    return null;
  }

  if (env.DEV) {
    (
      self as typeof self & {
        FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
      }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = env.VITE_APPCHECK_DEBUG_TOKEN || true;
  }

  try {
    const provider =
      env.VITE_RECAPTCHA_PROVIDER === "v3"
        ? new ReCaptchaV3Provider(RECAPTCHA_SITE_KEY)
        : new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY);

    return initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    // Déjà initialisé (HMR) ou clé invalide : l'application reste utilisable.
    console.warn("[Life Trace] App Check non initialisé :", error);
    return null;
  }
}

export const appCheck = setupAppCheck();

// Authentication — session conservée entre les visites.
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => undefined);

// Firestore — cache local persistant (lecture hors-ligne, multi-onglets).
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
