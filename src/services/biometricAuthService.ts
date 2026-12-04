import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

const BIOMETRIC_KEY_PREFIX = 'app_biometric_enabled_';

export interface BiometricCapabilities {
  isSupported: boolean;
  hasHardware: boolean;
  isEnrolled: boolean;
  label: string;
}

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
}

function getStorageKey(userId: string): string {
  return `${BIOMETRIC_KEY_PREFIX}${userId}`;
}

export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  if (Platform.OS === 'web') {
    return {
      isSupported: false,
      hasHardware: false,
      isEnrolled: false,
      label: 'No disponible en web',
    };
  }

  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    let label = 'Biometría';
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      label = Platform.OS === 'ios' ? 'Face ID' : 'Reconocimiento facial';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      label = Platform.OS === 'ios' ? 'Touch ID' : 'Huella digital';
    } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      label = 'Reconocimiento de iris';
    }

    return {
      isSupported: hasHardware && isEnrolled,
      hasHardware,
      isEnrolled,
      label,
    };
  } catch (error) {
    console.error('Error checking biometric capabilities:', error);
    return {
      isSupported: false,
      hasHardware: false,
      isEnrolled: false,
      label: 'No disponible',
    };
  }
}

export async function isBiometricEnabled(userId?: string | null): Promise<boolean> {
  if (!userId) return false;
  try {
    const val = await AsyncStorage.getItem(getStorageKey(userId));
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setBiometricEnabled(
  userId: string,
  enabled: boolean
): Promise<void> {
  try {
    await AsyncStorage.setItem(getStorageKey(userId), enabled ? 'true' : 'false');
  } catch (error) {
    console.error('Error saving biometric setting:', error);
    throw error;
  }
}

export async function authenticateWithBiometrics(
  promptMessage = 'Verifica tu identidad para acceder a ControlFin'
): Promise<BiometricAuthResult> {
  if (Platform.OS === 'web') {
    return { success: false, error: 'La biometría no está disponible en navegador web.' };
  }

  try {
    const capabilities = await getBiometricCapabilities();
    if (!capabilities.hasHardware) {
      return {
        success: false,
        error: 'Este dispositivo no cuenta con sensor biométrico compatible.',
      };
    }
    if (!capabilities.isEnrolled) {
      return {
        success: false,
        error:
          'No tienes huella o rostro registrado en los ajustes del dispositivo.',
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      fallbackLabel: 'Usar código del dispositivo',
      disableDeviceFallback: false,
    });

    if (result.success) {
      return { success: true };
    }

    return {
      success: false,
      error:
        result.error === 'user_cancel' || result.error === 'system_cancel'
          ? 'Autenticación cancelada.'
          : 'No se pudo verificar tu identidad.',
    };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Error al ejecutar la verificación biométrica.',
    };
  }
}
