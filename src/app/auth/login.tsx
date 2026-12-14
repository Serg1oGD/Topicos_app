import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import { BrandLogo } from '../../components/BrandLogo';
import { AppThemeColors, cardShadow, heroShadow } from '../../constants/design';
import { useBiometricLock } from '../../context/BiometricContext';
import { useAppTheme } from '../../context/ThemeContext';
import { handleAppleSignIn } from '../../services/authApple';
import { useGoogleAuth } from '../../services/authGoogle';
import { auth } from '../../services/firebaseConfig';

export default function LoginScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { capabilities, setEnableBiometricsAfterLogin } = useBiometricLock();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [biometricOptIn, setBiometricOptIn] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    promptGoogleSignIn,
    isReady,
    isLoading: googleLoading,
    error: googleError,
  } = useGoogleAuth();

  useEffect(() => {
    if (googleError && Platform.OS !== 'web') {
      Alert.alert('Error con Google', googleError);
    }
  }, [googleError]);

  const handleToggleBiometricOptIn = (value: boolean) => {
    setBiometricOptIn(value);
    setEnableBiometricsAfterLogin(value);
  };

  const visibleError = googleError || formError;

  // Autenticación con Correo y Contraseña en Firebase
  const handleLogin = async () => {
    setFormError(null);
    if (!email.trim() || !password.trim()) {
      const msg = 'Por favor ingresa tu correo y contraseña.';
      setFormError(msg);
      Alert.alert('Campos vacíos', msg);
      return;
    }

    try {
      setEnableBiometricsAfterLogin(biometricOptIn);
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/tabs/home' as any);
    } catch (error: any) {
      console.error('Error de autenticación:', error);
      const msg = 'Credenciales incorrectas o usuario no encontrado.';
      setFormError(msg);
      Alert.alert('Error al iniciar sesión', msg);
    }
  };

  return (
    <ResponsiveScreen backgroundColor={colors.background} maxWidth={480} keyboardAvoiding>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Encabezado de marca */}
        <View style={styles.header}>
          <View style={styles.logoHalo}>
            <BrandLogo variant="brand" size={76} showGlow />
          </View>
          <Text style={styles.title}>¡Bienvenido a ControlFin!</Text>
          <Text style={styles.subtitle}>
            Controla tus gastos, analiza tus finanzas e impulsa tus metas con IA
          </Text>
          <View style={styles.highlightsRow}>
            <View style={styles.highlightPill}>
              <Ionicons name="analytics-outline" size={13} color={colors.primary} />
              <Text style={styles.highlightText}>Análisis</Text>
            </View>
            <View style={styles.highlightPill}>
              <Ionicons name="sparkles-outline" size={13} color={colors.income} />
              <Text style={styles.highlightText}>Asistente IA</Text>
            </View>
            <View style={styles.highlightPill}>
              <Ionicons name="trending-up-outline" size={13} color={colors.info} />
              <Text style={styles.highlightText}>Inversiones</Text>
            </View>
          </View>
        </View>

        {/* Tarjeta de formulario */}
        <View style={styles.formCard}>
          <Text style={styles.inputLabel}>Correo electrónico</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="mail-outline"
              size={19}
              color={colors.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="tucorreo@email.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <Text style={styles.inputLabel}>Contraseña</Text>
          <View style={styles.inputContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color={colors.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {Platform.OS !== 'web' && capabilities.isSupported ? (
            <View style={styles.biometricRow}>
              <View style={styles.biometricTextWrap}>
                <Ionicons name="finger-print-outline" size={18} color={colors.primary} />
                <Text style={styles.biometricLabel}>
                  Proteger con {capabilities.label} al abrir o reiniciar
                </Text>
              </View>
              <Switch
                value={biometricOptIn}
                onValueChange={handleToggleBiometricOptIn}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          ) : null}

          <TouchableOpacity style={styles.forgotPasswordContainer}>
            <Text style={styles.forgotPasswordText}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} activeOpacity={0.85}>
            <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>

          {visibleError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={18} color={colors.expense} />
              <Text style={styles.errorBannerText}>{visibleError}</Text>
            </View>
          ) : null}

          {/* Separador */}
          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o continúa con</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Botones Sociales */}
          <TouchableOpacity
            style={[styles.socialButton, (!isReady || googleLoading) && styles.disabledButton]}
            disabled={!isReady || googleLoading}
            onPress={() => {
              setFormError(null);
              setEnableBiometricsAfterLogin(biometricOptIn);
              void promptGoogleSignIn();
            }}
            activeOpacity={0.8}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color={colors.primary} style={styles.socialIcon} />
            ) : (
              <Ionicons name="logo-google" size={19} color="#DB4437" style={styles.socialIcon} />
            )}
            <Text style={styles.socialButtonText}>
              {googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}
            </Text>
          </TouchableOpacity>

          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={[styles.socialButton, styles.appleButton]}
              onPress={async () => {
                setEnableBiometricsAfterLogin(biometricOptIn);
                await handleAppleSignIn();
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="logo-apple" size={20} color="#FFFFFF" style={styles.socialIcon} />
              <Text style={styles.appleButtonText}>Continuar con Apple</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Footer / Enlace a Registro */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>¿No tienes cuenta? </Text>
          <Pressable onPress={() => router.push('/auth/register' as any)}>
            <Text style={styles.linkText}>Regístrate gratis</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    scrollContainer: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingTop: 28,
      paddingBottom: 24,
    },
    header: {
      alignItems: 'center',
      marginBottom: 22,
    },
    logoHalo: {
      padding: 6,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      marginBottom: 14,
    },
    highlightsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginTop: 12,
    },
    highlightPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    highlightText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    title: {
      fontSize: 26,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
      letterSpacing: -0.4,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 20,
      paddingHorizontal: 12,
    },
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 22,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    inputLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 6,
      marginLeft: 2,
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      height: 50,
      marginBottom: 16,
    },
    inputIcon: {
      marginRight: 10,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: colors.text,
    },
    eyeButton: {
      padding: 4,
    },
    biometricRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 12,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
    },
    biometricTextWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    biometricLabel: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    forgotPasswordContainer: {
      alignItems: 'flex-end',
      marginTop: -4,
      marginBottom: 20,
    },
    forgotPasswordText: {
      fontSize: 13,
      color: colors.primary,
      fontWeight: '600',
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      height: 52,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      ...heroShadow,
    },
    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: colors.expenseSoft,
      borderWidth: 1,
      borderColor: colors.expense,
    },
    errorBannerText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: colors.expense,
      lineHeight: 18,
    },
    dividerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 20,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: 12,
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    socialButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      height: 50,
      marginBottom: 10,
    },
    appleButton: {
      backgroundColor: '#111827',
      borderColor: '#111827',
    },
    disabledButton: {
      opacity: 0.55,
    },
    socialIcon: {
      marginRight: 10,
    },
    socialButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    appleButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 24,
    },
    footerText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    linkText: {
      fontSize: 14,
      color: colors.primary,
      fontWeight: '700',
    },
  });
