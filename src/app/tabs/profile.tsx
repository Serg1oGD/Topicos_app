import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import React, { useMemo } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import { BrandLogo } from '../../components/BrandLogo';
import { AppThemeColors, cardShadow, heroShadow } from '../../constants/design';
import { useBiometricLock } from '../../context/BiometricContext';
import { useAppTheme } from '../../context/ThemeContext';
import { auth } from '../../services/firebaseConfig';

export default function ProfileScreen() {
  const { colors, isDark, toggleDarkMode } = useAppTheme();
  const { biometricEnabled, capabilities, lockApp } = useBiometricLock();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const currentUser = auth.currentUser;
  const displayName = currentUser?.displayName || 'Usuario ControlFin';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U';

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } finally {
      router.replace('/auth/login' as any);
    }
  };

  return (
    <ResponsiveScreen backgroundColor={colors.background} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mi Perfil</Text>
        <BrandLogo variant="brand" size={34} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Tarjeta Avatar e Información */}
        <View style={styles.profileCard}>
          <View style={styles.avatarRing}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>
          </View>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.userEmail}>{currentUser?.email || 'Sin sesión activa'}</Text>
          <View style={styles.statusPill}>
            <Ionicons name="shield-checkmark" size={13} color={colors.income} />
            <Text style={styles.statusPillText}>
              {biometricEnabled ? `Protegida con ${capabilities.label}` : 'Cuenta protegida'}
            </Text>
          </View>
        </View>

        {/* Menú Principal */}
        <Text style={styles.sectionLabel}>Herramientas</Text>
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-assistant' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.primary} />
              </View>
              <Text style={styles.menuText}>Asistente Financiero IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/goals' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="flag-outline" size={19} color="#EC4899" />
              </View>
              <Text style={styles.menuText}>Metas y Ahorros</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/tabs/budget' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.infoSoft }]}>
                <Ionicons name="pie-chart-outline" size={19} color={colors.info} />
              </View>
              <Text style={styles.menuText}>Presupuesto mensual</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/alerts' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.warningSoft }]}>
                <Ionicons name="notifications-outline" size={19} color={colors.warning} />
              </View>
              <Text style={styles.menuText}>Centro de Alertas</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/tabs/stats' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.infoSoft }]}>
                <Ionicons name="analytics-outline" size={19} color={colors.info} />
              </View>
              <Text style={styles.menuText}>Análisis de Gastos</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-analysis' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.incomeSoft }]}>
                <Ionicons name="sparkles-outline" size={19} color={colors.income} />
              </View>
              <Text style={styles.menuText}>Diagnóstico Financiero IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons
                  name={isDark ? 'moon' : 'moon-outline'}
                  size={19}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.menuText}>Tema oscuro</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={() => void toggleDarkMode()}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {Platform.OS !== 'web' && biometricEnabled ? (
            <>
              <View style={styles.divider} />
              <TouchableOpacity style={styles.menuItem} onPress={lockApp}>
                <View style={styles.menuLeft}>
                  <View style={[styles.iconBox, { backgroundColor: colors.incomeSoft }]}>
                    <Ionicons name="finger-print-outline" size={19} color={colors.income} />
                  </View>
                  <Text style={styles.menuText}>Bloquear con {capabilities.label}</Text>
                </View>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </>
          ) : null}

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/settings' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name="settings-outline" size={19} color={colors.textSecondary} />
              </View>
              <Text style={styles.menuText}>Configuración</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Botón Cerrar Sesión */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color={colors.expense} />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </TouchableOpacity>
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
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 8,
    },
    headerTitle: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.3,
    },
    scrollContainer: {
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 28,
    },
    profileCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      paddingVertical: 24,
      paddingHorizontal: 20,
      alignItems: 'center',
      marginBottom: 22,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    avatarRing: {
      padding: 4,
      borderRadius: 42,
      borderWidth: 2,
      borderColor: colors.primaryLight,
      marginBottom: 12,
    },
    avatarContainer: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      ...heroShadow,
    },
    avatarInitial: {
      fontSize: 28,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    userName: {
      fontSize: 19,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 3,
    },
    userEmail: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 12,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.incomeSoft,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 12,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.income,
    },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
      marginLeft: 4,
    },
    menuSection: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 4,
      paddingHorizontal: 14,
      marginBottom: 22,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    menuItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 13,
    },
    menuLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconBox: {
      width: 38,
      height: 38,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    menuText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginLeft: 50,
    },
    logoutButton: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      height: 52,
      borderRadius: 16,
      backgroundColor: colors.expenseSoft,
      borderWidth: 1,
      borderColor: colors.expense,
    },
    logoutText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.expense,
    },
  });
