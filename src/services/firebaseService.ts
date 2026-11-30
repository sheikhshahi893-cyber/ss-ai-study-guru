import { Capacitor } from "@capacitor/core";
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  deleteUser,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  getDocs,
  deleteDoc,
  collection,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import firebaseAiConfig from "../../firebase-ai-config.json";

// Initialize default Firebase App (Auth & Firestore)
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize dedicated Firebase App for Firebase AI Logic (fir-s-ai-study-guru)
export const hybridAiApp: FirebaseApp =
  getApps().find((existing) => existing.name === "hybrid-ai-logic") ||
  initializeApp(firebaseAiConfig, "hybrid-ai-logic");

// Safe Firebase App Check initialization (non-blocking if site key is not configured yet)
function initSafeAppCheck(targetApp: FirebaseApp): AppCheck | null {
  if (typeof window === "undefined") return null;

  try {
    const envSiteKey = (import.meta.env?.VITE_FIREBASE_RECAPTCHA_SITE_KEY as string | undefined)?.trim();
    const configSiteKey = (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey?.trim();
    const siteKey = envSiteKey || configSiteKey || "";

    if (!siteKey) {
      return null;
    }

    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }

    return initializeAppCheck(targetApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn("Firebase App Check skipped safely:", err);
    return null;
  }
}

export const appCheck = initSafeAppCheck(app);
export const hybridAppCheck = initSafeAppCheck(hybridAiApp);

// Initialize Auth & Firestore with dedicated Database ID and reliable long-polling transport
export const auth = getAuth(app);
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

// Startup Firestore connection check
async function testConnection(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration (Firestore offline).");
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role?: "student" | "advocate" | "govt_aspirant" | "teacher";
  xp?: number;
  level?: number;
  streak?: number;
  providerId?: string;
}

export function mapAuthError(error: any): string {
  const code = error?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Please sign in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 6 characters.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password. Please check your details and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes before trying again.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support at sheikhshahi893@gmail.com.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not yet enabled in Firebase Console. Please enable Email/Password under Authentication → Sign-in method.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection and try again.";
    case "auth/popup-blocked":
      return "Sign-in pop-up was blocked by the browser. Please allow pop-ups or use Email & Password.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled before completion.";
    case "auth/unauthorized-domain":
      return "This domain is not yet authorized for Google Sign-In. Please sign in with Email & Password, or authorize this domain in Firebase Console.";
    case "auth/operation-not-supported-in-this-environment":
      return "Google pop-up sign-in is not supported in this browser environment. Please use Email & Password.";
    case "auth/requires-recent-login":
      return "REQUIRES_RECENT_LOGIN";
    default:
      return error?.message || "Authentication failed. Please try again.";
  }
}

// Helper to save or sync profile in Firestore (enforcing blueprint field limits)
export async function syncUserProfile(
  user: FirebaseUser,
  overrideName?: string
): Promise<UserProfile> {
  const cleanName = (overrideName || user.displayName || "Scholar Student").trim().slice(0, 100);
  const cleanEmail = (user.email || "").trim().slice(0, 150);
  const cleanPhoto = user.photoURL ? user.photoURL.slice(0, 500) : null;
  const primaryProvider = user.providerData?.[0]?.providerId || "password";

  const userProfile: UserProfile = {
    uid: user.uid,
    displayName: cleanName,
    email: cleanEmail || null,
    photoURL: cleanPhoto,
    role: "student",
    xp: 150,
    level: 1,
    streak: 1,
    providerId: primaryProvider,
  };

  const docPath = `users/${user.uid}`;
  try {
    const userDocRef = doc(db, "users", user.uid);
    const existingDoc = await getDoc(userDocRef);
    if (!existingDoc.exists()) {
      await setDoc(userDocRef, {
        uid: user.uid,
        displayName: cleanName,
        email: cleanEmail,
        photoURL: cleanPhoto,
        role: "student",
        xp: 150,
        level: 1,
        streak: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      const data = existingDoc.data();
      userProfile.displayName = (data?.displayName as string) || cleanName;
      userProfile.role = (data?.role as UserProfile["role"]) || "student";
      userProfile.xp = typeof data?.xp === "number" ? data.xp : 150;
      userProfile.level = typeof data?.level === "number" ? data.level : 1;
      userProfile.streak = typeof data?.streak === "number" ? data.streak : 1;
    }
  } catch (err) {
    console.warn("User profile sync note:", err);
  }

  return userProfile;
}

// Real Firebase Email/Password Registration
export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<UserProfile> {
  const cleanName = fullName.trim().slice(0, 100);
  const cleanEmail = email.trim().slice(0, 150);

  if (!cleanName || cleanName.length < 2) {
    throw new Error("Please enter your full name (at least 2 characters).");
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters long.");
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateProfile(credential.user, { displayName: cleanName });
    return await syncUserProfile(credential.user, cleanName);
  } catch (error: any) {
    throw new Error(mapAuthError(error));
  }
}

// Real Firebase Email/Password Login
export async function loginWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().slice(0, 150);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (!password) {
    throw new Error("Please enter your password.");
  }

  try {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return await syncUserProfile(credential.user);
  } catch (error: any) {
    throw new Error(mapAuthError(error));
  }
}

// Real Firebase Password Reset
export async function resetPassword(email: string): Promise<void> {
  const cleanEmail = email.trim().slice(0, 150);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter your registered email address first.");
  }

  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (error: any) {
    throw new Error(mapAuthError(error));
  }
}

// Sign In with Google Popup (Web only — Android WebView uses Email & Password cleanly)
export async function loginWithGoogle(): Promise<UserProfile> {
  if (Capacitor.isNativePlatform()) {
    throw new Error(
      "Please sign in or create a free account using your Email & Password above inside the Android app."
    );
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return await syncUserProfile(result.user);
  } catch (error: any) {
    if (error?.code === "auth/popup-blocked") {
      try {
        await signInWithRedirect(auth, googleProvider);
        throw new Error("Redirecting to Google Sign-In...");
      } catch {
        throw new Error(mapAuthError(error));
      }
    }
    throw new Error(mapAuthError(error));
  }
}

// Check redirect login result on page load
export async function checkRedirectLogin(): Promise<UserProfile | null> {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      return await syncUserProfile(result.user);
    }
  } catch (err) {
    console.warn("Redirect login check note:", err);
  }
  return null;
}

// Guest Session helper (strictly marked guest, not Firebase auth)
export function createGuestSession(name: string = "Guest Scholar"): UserProfile {
  return {
    uid: "guest_" + Date.now(),
    displayName: name,
    email: null,
    photoURL: null,
    role: "student",
    xp: 0,
    level: 1,
    streak: 1,
    providerId: "guest",
  };
}

// Secure Account Deletion (Deletes Firestore user docs + Firebase Auth account)
export async function deleteUserAccount(currentPassword?: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("No authenticated user session found.");
  }

  const isPasswordUser = user.providerData.some((p) => p.providerId === "password");

  try {
    if (currentPassword && isPasswordUser && user.email) {
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
    }

    // Delete user bookmarks subcollection if any exist
    const bookmarksPath = `users/${user.uid}/bookmarks`;
    try {
      const bookmarksSnap = await getDocs(collection(db, "users", user.uid, "bookmarks"));
      await Promise.all(bookmarksSnap.docs.map((d) => deleteDoc(d.ref)));
    } catch (err: any) {
      if (err?.message?.includes("Missing or insufficient permissions")) {
        handleFirestoreError(err, OperationType.DELETE, bookmarksPath);
      }
    }

    // Delete user profile document
    const userPath = `users/${user.uid}`;
    try {
      await deleteDoc(doc(db, "users", user.uid));
    } catch (err: any) {
      if (err?.message?.includes("Missing or insufficient permissions")) {
        handleFirestoreError(err, OperationType.DELETE, userPath);
      }
    }

    // Delete Firebase Auth account
    await deleteUser(user);
    localStorage.removeItem("ss_guest_user");
  } catch (error: any) {
    if (error?.code === "auth/requires-recent-login") {
      if (!isPasswordUser) {
        await reauthenticateWithPopup(user, googleProvider);
        const bookmarksSnap = await getDocs(collection(db, "users", user.uid, "bookmarks")).catch(() => null);
        if (bookmarksSnap) {
          await Promise.all(bookmarksSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
        }
        await deleteDoc(doc(db, "users", user.uid)).catch(() => {});
        await deleteUser(user);
        localStorage.removeItem("ss_guest_user");
        return;
      }
      throw new Error("REQUIRES_RECENT_LOGIN");
    }
    throw new Error(mapAuthError(error));
  }
}

// Log Out
export async function logoutUser(): Promise<void> {
  localStorage.removeItem("ss_guest_user");
  await signOut(auth);
}

// Subscribe to Auth state
export function onAuthUpdate(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, callback);
}
