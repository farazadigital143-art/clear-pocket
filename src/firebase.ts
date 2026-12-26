import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface SignInOutcome {
  user: User | null;
  needsExternalBrowser?: boolean;
  standaloneUrl?: string;
  errorMessage?: string;
  errorCode?: string;
}

export interface PasswordResetOutcome {
  ok: boolean;
  message: string;
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: string }).code)
    : '';
}

function formatAuthError(code: string, fallback: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support or an admin.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Try again or use Forgot Password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email & Password sign-in is not enabled yet in this workspace. Please click "Continue with Google (Instant Access)" above to sign in right now, or ask the admin to enable Email/Password in Firebase Authentication.';
    default:
      return fallback;
  }
}

export async function signInWithGoogle(): Promise<SignInOutcome> {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return { user: null };
  }

  const inIframe = window.self !== window.top;
  try {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(auth, provider);
    return { user: credential.user };
  } catch (err: unknown) {
    const code = getAuthErrorCode(err);
    const popupFallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      'auth/unauthorized-domain',
    ]);
    if (inIframe || popupFallbackCodes.has(code)) {
      return {
        user: null,
        needsExternalBrowser: true,
        standaloneUrl: standaloneUrl.toString(),
        errorCode: code,
        errorMessage:
          code === 'auth/unauthorized-domain'
            ? 'Sign-in domain is still propagating. Open in a new browser tab or reload in a moment.'
            : 'Sign-in popup could not complete inside this view. Open Clear Pocket in a full browser tab to sign in.',
      };
    }
    return {
      user: null,
      errorCode: code,
      errorMessage: formatAuthError(
        code,
        err instanceof Error ? err.message : 'Unable to complete sign-in.'
      ),
    };
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<SignInOutcome> {
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { user: credential.user };
  } catch (err: unknown) {
    const code = getAuthErrorCode(err);
    return {
      user: null,
      errorCode: code,
      errorMessage: formatAuthError(
        code,
        err instanceof Error ? err.message : 'Unable to sign in with email and password.'
      ),
    };
  }
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<SignInOutcome> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanedName = fullName.trim().slice(0, 80);
    if (cleanedName) {
      await updateProfile(credential.user, { displayName: cleanedName });
    }
    return { user: credential.user };
  } catch (err: unknown) {
    const code = getAuthErrorCode(err);
    return {
      user: null,
      errorCode: code,
      errorMessage: formatAuthError(
        code,
        err instanceof Error ? err.message : 'Unable to create your account.'
      ),
    };
  }
}

export async function resetPasswordByEmail(email: string): Promise<PasswordResetOutcome> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return {
      ok: true,
      message: `Password reset email sent to ${email.trim()}. Check your inbox and spam folder.`,
    };
  } catch (err: unknown) {
    const code = getAuthErrorCode(err);
    return {
      ok: false,
      message: formatAuthError(
        code,
        err instanceof Error ? err.message : 'Unable to send password reset email.'
      ),
    };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
