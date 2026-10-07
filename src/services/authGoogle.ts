import { useEffect } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from './firebaseConfig'; // Tu instancia de Firebase Auth

export function useGoogleAuth() {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    // Sustituye con tus Client IDs creados en Google Cloud Console / Firebase
    iosClientId: 'TU_IOS_CLIENT_ID.apps.googleusercontent.com',
    androidClientId: 'TU_ANDROID_CLIENT_ID.apps.googleusercontent.com',
    webClientId: 'TU_WEB_CLIENT_ID.apps.googleusercontent.com',
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      
      signInWithCredential(auth, credential)
        .then((userCredential) => {
          console.log('Usuario autenticado con Google:', userCredential.user.email);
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