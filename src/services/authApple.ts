import * as AppleAuthentication from 'expo-apple-authentication';
import { OAuthProvider, signInWithCredential, type User } from 'firebase/auth';
import { auth } from './firebaseConfig';

export async function signInWithApple(): Promise<User | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      console.warn('Apple Authentication no devolvió un identityToken válido.');
      return null;
    }

    const provider = new OAuthProvider('apple.com');
    const firebaseCredential = provider.credential({
      idToken: credential.identityToken,
      accessToken: credential.authorizationCode,
    });

    const userCredential = await signInWithCredential(auth, firebaseCredential);
    return userCredential.user;
  } catch (error: any) {
    if (
      error?.code === 'ERR_REQUEST_CANCELED' ||
      error?.code === 'ERR_CANCELED' ||
      error?.message === 'User canceled'
    ) {
      console.log('El usuario canceló el inicio de sesión con Apple');
      return null;
    }

    console.error('Error en autenticación con Apple:', error);
    return null;
  }
}