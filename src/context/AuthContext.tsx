import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import { checkIsSuperAdmin, ensureUserProfile } from '../services/platformService';
import type { UserProfile } from '../types/store';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  isEmailVerified: boolean;
  isSuperAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<{ needsVerification: boolean }>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console. Enable "Email/Password" under Authentication → Sign-in method, or use "Continue with Google" below.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your details and try again.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completion.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const syncVerifiedSession = useCallback(async (currentUser: User | null) => {
    if (!currentUser || !currentUser.emailVerified) {
      setUserProfile(null);
      setIsSuperAdmin(false);
      return;
    }

    const [profile, adminFlag] = await Promise.all([
      ensureUserProfile(currentUser).catch((err) => {
        console.error('Failed to sync user profile:', err);
        return null;
      }),
      checkIsSuperAdmin(currentUser).catch(() => false),
    ]);
    setUserProfile(profile);
    setIsSuperAdmin(adminFlag);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsEmailVerified(Boolean(currentUser?.emailVerified));
      setAuthReady(true);
      void syncVerifiedSession(currentUser);
    });
    return unsubscribe;
  }, [syncVerifiedSession]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncVerifiedSession(cred.user);
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, [syncVerifiedSession]);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendEmailVerification(cred.user);
      setUser(auth.currentUser);
      setIsEmailVerified(Boolean(auth.currentUser?.emailVerified));
      return { needsVerification: !cred.user.emailVerified };
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await syncVerifiedSession(cred.user);
      } catch (error) {
        throw new Error(formatAuthError(error));
      }
    },
    [syncVerifiedSession]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('No active account found.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    const verified = Boolean(refreshed?.emailVerified);
    setIsEmailVerified(verified);
    if (refreshed && verified) {
      await syncVerifiedSession(refreshed);
    }
    return verified;
  }, [syncVerifiedSession]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    setIsSuperAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        userProfile,
        isEmailVerified,
        isSuperAdmin,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        resendVerificationEmail,
        refreshAuthUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
