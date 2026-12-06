import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow } from '../constants/design';
import { useBiometricLock } from '../context/BiometricContext';
import { ThemeMode, useAppTheme } from '../context/ThemeContext';
import { auth } from '../services/firebaseConfig';

const STORAGE_KEYS = {
  CURRENCY: 'app_currency',
  NOTIFICATIONS: 'app_notifications',
};

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'light', label: 'Claro', icon: 'sunny-outline' },
  { id: 'dark', label: 'Oscuro', icon: 'moon-outline' },
  { id: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
];

export default function SettingsScreen() {
  const { themeMode, setThemeMode, colors } = useAppTheme();
  const {
    biometricEnabled,
    capabilities,
    isAuthenticating,
    toggleBiometricLock,
  } = useBiometricLock();

  const styles = useMemo(() => createStyles(colors), [colors]);

  const [currency, setCurrency] = useState<'MXN' | 'USD'>('MXN');
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(true);
  const [biometricMessage, setBiometricMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.CURRENCY),
      AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS),
    ])
      .then(([storedCurrency, storedNotifications]) => {
        if (!mounted) return;
        if (storedCurrency === 'MXN' || storedCurrency === 'USD') {
          setCurrency(storedCurrency);
        }
        if (storedNotifications !== null) {
          setNotificationsEnabled(storedNotifications === 'true');
        }
      })
      .catch((error) => {
        console.error('Error loading settings:', error);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const saveSetting = async (key: string, value: string) => {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.error('Error saving setting:', error);
    }
  };

  const changeCurrency = async (newCurrency: 'MXN' | 'USD') => {
    setCurrency(newCurrency);
    await saveSetting(STORAGE_KEYS.CURRENCY, newCurrency);
    Alert.alert(
      'Moneda cambiada',
      `La moneda ahora es ${newCurrency === 'MXN' ? 'Pesos Mexicanos (MXN)' : 'Dólares (USD)'}. ` +
        'Los precios y balances se actualizarán en la próxima consulta.'
    );
  };

  const handleToggleNotifications = async (value: boolean) => {
    setNotificationsEnabled(value);
    await saveSetting(STORAGE_KEYS.NOTIFICATIONS, value ? 'true' : 'false');
  };

  const handleToggleBiometrics = async (nextValue: boolean) => {
    setBiometricMessage(null);
    const res = await toggleBiometricLock(nextValue);
    if (!res.ok && res.message) {
      setBiometricMessage(res.message);
      Alert.alert('Autenticación biométrica', res.message);
    }
  };

  const biometricSubtitle = !auth.currentUser
    ? 'Inicia sesión para activar la protección biométrica'
    : Platform.OS === 'web'
      ? 'Disponible solo en dispositivos iOS y Android'
      : !capabilities.hasHardware
        ? 'Tu dispositivo no tiene sensor biométrico compatible'
        : !capabilities.isEnrolled
          ? 'Registra una huella o Face ID en los ajustes del teléfono'
          : biometricEnabled
            ? `Protegido con ${capabilities.label}`
            : `Usa ${capabilities.label} al abrir o volver a la app`;

  return (
    <ResponsiveScreen backgroundColor={colors.background}>
      {/* Encabezado */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Configuración</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Apariencia */}
        <Text style={styles.sectionTitle}>Apariencia</Text>
        <View style={styles.card}>
          <View style={styles.themeHeaderRow}>
            <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="contrast-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Tema de la aplicación</Text>
              <Text style={styles.rowSubtext}>
                Cambia entre modo claro, oscuro o automático según tu sistema
              </Text>
            </View>
          </View>

          <View style={styles.themeSegmentTrack}>
            {THEME_OPTIONS.map((opt) => {
              const selected = themeMode === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.themeOption, selected && styles.themeOptionActive]}
                  onPress={() => void setThemeMode(opt.id)}
                >
                  <Ionicons
                    name={opt.icon}
                    size={16}
                    color={selected ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themeOptionText,
                      selected && styles.themeOptionTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Seguridad */}
        <Text style={styles.sectionTitle}>Seguridad</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.incomeSoft }]}>
                <Ionicons name="finger-print-outline" size={19} color={colors.income} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>Autenticación biométrica</Text>
                <Text style={styles.rowSubtext}>{biometricSubtitle}</Text>
              </View>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={(val) => void handleToggleBiometrics(val)}
              disabled={isAuthenticating || !auth.currentUser}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
          {biometricMessage ? (
            <Text style={[styles.rowSubtext, { color: colors.warning, paddingBottom: 12 }]}>
              {biometricMessage}
            </Text>
          ) : null}
        </View>

        {/* Preferencias Generales */}
        <Text style={styles.sectionTitle}>General</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => void changeCurrency(currency === 'MXN' ? 'USD' : 'MXN')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="cash-outline" size={18} color={colors.primary} />
              </View>
              <Text style={styles.rowLabel}>Moneda principal</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.rowValue}>
                {currency === 'MXN' ? 'MXN ($)' : 'USD ($)'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.warningSoft }]}>
                <Ionicons name="notifications-outline" size={18} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>Notificaciones Push</Text>
                <Text style={styles.rowSubtext}>
                  Alertas de presupuesto, ahorros y recordatorios
                </Text>
              </View>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(val) => void handleToggleNotifications(val)}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Acerca de */}
        <Text style={styles.sectionTitle}>Acerca de</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.rowIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={colors.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Versión de la aplicación</Text>
            </View>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
        </View>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    scrollContainer: {
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 28,
    },
    sectionTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
      marginLeft: 4,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 4,
      marginBottom: 22,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    themeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: 12,
      paddingBottom: 10,
    },
    themeSegmentTrack: {
      flexDirection: 'row',
      gap: 8,
      backgroundColor: colors.background,
      padding: 5,
      borderRadius: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    themeOption: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 10,
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
    },
    themeOptionText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    themeOptionTextActive: {
      color: '#FFFFFF',
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      gap: 12,
    },
    rowLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 11,
      justifyContent: 'center',
      alignItems: 'center',
    },
    rowLabel: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    rowSubtext: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
    },
    rowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    rowValue: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginLeft: 48,
    },
  });
