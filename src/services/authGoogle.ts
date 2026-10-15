import { useEffect } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from './firebaseConfig';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { router } from 'expo-router';

WebBrowser.maybeCompleteAuthSession();

console.log("WEB_CLIENT_ID actual:", process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);

export function useGoogleAuth() {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: 'TU_IOS_CLIENT_ID.apps.googleusercontent.com',
    androidClientId: 'TU_ANDROID_CLIENT_ID.apps.googleusercontent.com',
    webClientId: '192295271683-17pkolo6pmu9cn57gh53tm457ifbru69.apps.googleusercontent.com',
    redirectUri: makeRedirectUri({
      scheme: 'controlfin',
    }),
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      signInWithCredential(auth, credential)
      .then(()=> {
      router.replace('/tabs/home' as any);
      })
      .catch((error) => {
        console.error('Error al iniciar sesión con Google:', error);
      });
    }
  }, [response]);

  return {
    promptGoogleSignIn: () => promptAsync(),
    isReady: !!request,
  };
}