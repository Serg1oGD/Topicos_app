import { router } from 'expo-router';
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { auth } from './firebaseConfig';

export interface GoogleAuthHookResult {
  promptGoogleSignIn: () => Promise<void>;
  isReady: boolean;
  isLoading: boolean;
  error: string | null;
}

function mapFirebaseGoogleError(error: any): string | null {
  const code = error?.code as string | undefined;
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/operation-not-allowed':
      return 'El inicio de sesión con Google no está habilitado en Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase Authentication (Authorized domains).';
    case 'auth/account-exists-with-different-credential':
      return 'Ya existe una cuenta registrada con este correo usando otro método de acceso.';
    case 'auth/network-request-failed':
      return 'Error de red al conectar con Google. Verifica tu conexión e inténtalo de nuevo.';
    default:
      return error?.message || 'No se pudo completar el inicio de sesión con Google.';
  }
}

/**
 * Web Google Sign-In using Firebase Auth popup (with redirect fallback if popups are blocked).
 */
export function useGoogleAuth(): GoogleAuthHookResult {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (active && result?.user) {
          router.replace('/tabs/home' as any);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('Error al completar redirección de Google:', err);
        const msg = mapFirebaseGoogleError(err);
        if (msg) setError(msg);
      });

    return () => {
      active = false;
    };
  }, []);

  const promptGoogleSignIn = useCallback(async () => {
    setError(null);
    setIsLoading(true);

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      await signInWithPopup(auth, provider);
      router.replace('/tabs/home' as any);
    } catch (err: any) {
      if (err?.code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          console.error('Error en signInWithRedirect:', redirectErr);
          setError(mapFirebaseGoogleError(redirectErr));
          return;
        }
      }

      console.error('Error al iniciar sesión con Google (Web):', err);
      const msg = mapFirebaseGoogleError(err);
      if (msg) setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    promptGoogleSignIn,
    isReady: true,
    isLoading,
    error,
  };
}
