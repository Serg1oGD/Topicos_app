import * as AppleAuthentication from 'expo-apple-authentication';
import { OAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from './firebaseConfig';
import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

export async function handleAppleSignIn() {
  try {
    // 1. Verificar si el dispositivo soporta autenticación de Apple
    const isAvailable = await AppleAuthentication.isAvailableAsync();
    if (!isAvailable) {
      Alert.alert('No compatible', 'El inicio de sesión con Apple no está disponible en este dispositivo o navegador.');
      return;
    }

    // 2. Solicitar credenciales a Apple
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error('No se pudo obtener el token de identidad de Apple.');
    }

    // 3. Crear credenciales de Firebase para Apple
    const provider = new OAuthProvider('apple.com');
    const firebaseCredential = provider.credential({
      idToken: credential.identityToken,
    });

    // 4. Iniciar sesión en Firebase y redirigir
    await signInWithCredential(auth, firebaseCredential);
    router.replace('/(tabs)/home' as any);

  } catch (error: any) {
    if (error.code === 'ERR_CANCELED') {
      console.log('El usuario canceló el inicio de sesión con Apple.');
    } else {
      console.error('Error al iniciar sesión con Apple:', error);
      Alert.alert('Error', 'No se pudo completar el inicio de sesión con Apple.');
    }
  }
}