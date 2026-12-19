import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCredential,
  signOut,
  OAuthProvider,
  GoogleAuthProvider,
  deleteUser,
  type Auth,
  type User,
} from 'firebase/auth';
import type { IosAuthUser } from './types';

const env = (import.meta as any).env || {};

const firebaseConfig = {
  apiKey: String(env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN || 'goldpulselive-76a8a.firebaseapp.com').trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID || 'goldpulselive-76a8a').trim(),
  storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET || 'goldpulselive-76a8a.firebasestorage.app').trim(),
  messagingSenderId: String(env.VITE_FIREBASE_MESSAGING_SENDER_ID || '575629263620').trim(),
  appId: String(env.VITE_FIREBASE_APP_ID || '1:575629263620:web:b30fd01d3c34e0f557c651').trim(),
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getIosFirebaseAuth(): Auth | null {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    try {
      cachedAuth = initializeAuth(cachedApp, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      });
    } catch {
      cachedAuth = getAuth(cachedApp);
    }
  }
  return cachedAuth;
}

function mapUser(u: User | null): IosAuthUser | null {
  if (!u) return null;
  return {
    uid: u.uid,
    email: u.email || '',
    displayName: u.displayName || u.email?.split('@')[0] || 'User',
    photoURL: u.photoURL || undefined,
    providerIds: u.providerData.map((p) => p.providerId),
  };
}

export function subscribeIosAuth(cb: (user: IosAuthUser | null) => void): () => void {
  const auth = getIosFirebaseAuth();
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (u) => cb(mapUser(u)));
}

export async function getIosIdToken(): Promise<string | undefined> {
  const auth = getIosFirebaseAuth();
  const u = auth?.currentUser;
  if (!u) return undefined;
  return u.getIdToken();
}

export async function iosSignInEmail(email: string, password: string): Promise<IosAuthUser> {
  const auth = getIosFirebaseAuth();
  if (!auth) throw new Error('AUTH_NOT_CONFIGURED');
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return mapUser(cred.user)!;
}

export async function iosSignUpEmail(email: string, password: string): Promise<IosAuthUser> {
  const auth = getIosFirebaseAuth();
  if (!auth) throw new Error('AUTH_NOT_CONFIGURED');
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return mapUser(cred.user)!;
}

export async function iosSignInWithAppleCredential(idToken: string, rawNonce?: string): Promise<IosAuthUser> {
  const auth = getIosFirebaseAuth();
  if (!auth) throw new Error('AUTH_NOT_CONFIGURED');
  const provider = new OAuthProvider('apple.com');
  const credObj = provider.credential({ idToken, rawNonce });
  const cred = await signInWithCredential(auth, credObj);
  return mapUser(cred.user)!;
}

export async function iosSignInWithGoogleCredential(idToken: string): Promise<IosAuthUser> {
  const auth = getIosFirebaseAuth();
  if (!auth) throw new Error('AUTH_NOT_CONFIGURED');
  const credObj = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credObj);
  return mapUser(cred.user)!;
}

export async function iosSignOut(): Promise<void> {
  const auth = getIosFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function iosDeleteCurrentFirebaseUser(): Promise<void> {
  const auth = getIosFirebaseAuth();
  const u = auth?.currentUser;
  if (u) await deleteUser(u);
}
