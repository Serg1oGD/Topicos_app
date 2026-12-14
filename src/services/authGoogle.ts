import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Google from 'expo-auth-session/providers/google';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { auth } from './firebaseConfig';

WebBrowser.maybeCompleteAuthSession();

export interface GoogleAuthHookResult {
  promptGoogleSignIn: () => Promise<void>;
  isReady: boolean;
  isLoading: boolean;
  error: string | null;
}

const DEFAULT_WEB_CLIENT_ID =
  '192295271683-17pkolo6pmu9cn57gh53tm457ifbru69.apps.googleusercontent.com';

const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
const WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || DEFAULT_WEB_CLIENT_ID;

/**
 * Native (iOS / Android) Google Sign-In via expo-auth-session + Firebase credential.
 */
export function useGoogleAuth(): GoogleAuthHookResult {
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: IOS_CLIENT_ID || 'UNCONFIGURED_IOS_CLIENT_ID',
    androidClientId: ANDROID_CLIENT_ID || 'UNCONFIGURED_ANDROID_CLIENT_ID',
    webClientId: WEB_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type !== 'success') return;

    let cancelled = false;
    const idToken =
      response.params?.id_token || response.authentication?.idToken;

    const completeSignIn = async () => {
      if (!idToken) {
        throw new Error(
          'No se recibió el token de identidad (id_token) de Google.'
        );
      }
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
      if (!cancelled) {
        router.replace('/tabs/home' as any);
      }
    };

    completeSignIn()
      .catch((err) => {
        if (cancelled) return;
        console.error('Error al iniciar sesión con Google:', err);
        setLocalError(
          err?.message || 'No se pudo iniciar sesión en Firebase con Google.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [response]);

  const promptGoogleSignIn = useCallback(async () => {
    setLocalError(null);

    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      setLocalError(
        'El inicio de sesión con Google en móvil requiere un Development Build o APK; Expo Go no soporta el esquema de redirección de Google.'
      );
      return;
    }

    const missingNativeId =
      (Platform.OS === 'android' && !ANDROID_CLIENT_ID) ||
      (Platform.OS === 'ios' && !IOS_CLIENT_ID);
    if (missingNativeId) {
      const envName =
        Platform.OS === 'android'
          ? 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'
          : 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID';
      setLocalError(`Falta configurar ${envName} en el archivo .env de la raíz.`);
      return;
    }

    if (!request) {
      setLocalError('La solicitud de Google aún no está lista. Intenta de nuevo.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await promptAsync();
      if (result.type !== 'success') {
        if (result.type === 'error') {
          setLocalError(
            result.error?.message ||
              'Google rechazó la solicitud de autenticación.'
          );
        }
        setIsLoading(false);
      }
    } catch (err: any) {
      setIsLoading(false);
      setLocalError(
        err?.message || 'No se pudo abrir el inicio de sesión con Google.'
      );
    }
  }, [promptAsync, request]);

  const responseError =
    response?.type === 'error'
      ? response.error?.message ||
        'Google rechazó la solicitud de autenticación.'
      : null;

  return {
    promptGoogleSignIn,
    isReady: !!request,
    isLoading,
    error: localError ?? responseError,
  };
}
