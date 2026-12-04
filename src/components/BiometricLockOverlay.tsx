import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppThemeColors, heroShadow } from '../constants/design';
import { useBiometricLock } from '../context/BiometricContext';
import { useAppTheme } from '../context/ThemeContext';

export function BiometricLockOverlay() {
  const {
    isLocked,
    capabilities,
    isAuthenticating,
    unlockWithBiometrics,
    signOutFromLock,
  } = useBiometricLock();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const autoPromptedRef = useRef(false);

  useEffect(() => {
    if (!isLocked) {
      autoPromptedRef.current = false;
      setErrorMessage(null);
      return;
    }

    if (!autoPromptedRef.current && Platform.OS !== 'web') {
      autoPromptedRef.current = true;
      void unlockWithBiometrics().then((ok) => {
        if (!ok) {
          setErrorMessage('Toca el botón para intentar nuevamente con tu biometría.');
        }
      });
    }
  }, [isLocked, unlockWithBiometrics]);

  if (!isLocked) return null;

  const handleRetry = async () => {
    setErrorMessage(null);
    const ok = await unlockWithBiometrics();
    if (!ok) {
      setErrorMessage('No se pudo verificar tu identidad. Intenta de nuevo.');
    }
  };

  const handleSignOut = async () => {
    await signOutFromLock();
    router.replace('/auth/login' as any);
  };

  const biometricIcon: keyof typeof Ionicons.glyphMap =
    capabilities.label.toLowerCase().includes('face') ||
    capabilities.label.toLowerCase().includes('facial')
      ? 'scan-outline'
      : 'finger-print-outline';

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name={biometricIcon} size={42} color={colors.primary} />
        </View>

        <Text style={styles.title}>ControlFin bloqueado</Text>
        <Text style={styles.subtitle}>
          Verifica tu identidad con {capabilities.label} para acceder a tus finanzas y metas.
        </Text>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <TouchableOpacity
          style={[styles.primaryButton, isAuthenticating && { opacity: 0.7 }]}
          onPress={handleRetry}
          disabled={isAuthenticating}
        >
          {isAuthenticating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name={biometricIcon} size={20} color="#FFFFFF" />
          )}
          <Text style={styles.primaryButtonText}>
            {isAuthenticating ? 'Verificando...' : `Desbloquear con ${capabilities.label}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={handleSignOut}>
          <Text style={styles.secondaryButtonText}>Cerrar sesión y usar contraseña</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 9999,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 24,
    },
    card: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: colors.surface,
      borderRadius: 28,
      padding: 28,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    iconCircle: {
      width: 84,
      height: 84,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 18,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 8,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 20,
    },
    errorText: {
      fontSize: 12,
      color: colors.expense,
      textAlign: 'center',
      marginBottom: 14,
      fontWeight: '600',
    },
    primaryButton: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      paddingVertical: 15,
      borderRadius: 16,
      marginBottom: 12,
      ...heroShadow,
    },
    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    secondaryButton: {
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    secondaryButtonText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
  });
