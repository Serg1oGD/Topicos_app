import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import { AppColors, cardShadow, heroShadow } from '../../constants/design';
import { auth } from '../../services/firebaseConfig';

export default function ProfileScreen() {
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
    <ResponsiveScreen backgroundColor={AppColors.background} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mi Perfil</Text>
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
            <Ionicons name="shield-checkmark" size={13} color={AppColors.income} />
            <Text style={styles.statusPillText}>Cuenta protegida</Text>
          </View>
        </View>

        {/* Menú Principal */}
        <Text style={styles.sectionLabel}>Herramientas</Text>
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-assistant' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: AppColors.primarySoft }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={19} color={AppColors.primary} />
              </View>
              <Text style={styles.menuText}>Asistente Financiero IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/goals' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#FDF2F8' }]}>
                <Ionicons name="flag-outline" size={19} color="#EC4899" />
              </View>
              <Text style={styles.menuText}>Metas y Ahorros</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/tabs/budget' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: AppColors.infoSoft }]}>
                <Ionicons name="pie-chart-outline" size={19} color={AppColors.info} />
              </View>
              <Text style={styles.menuText}>Presupuesto mensual</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/alerts' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: AppColors.warningSoft }]}>
                <Ionicons name="notifications-outline" size={19} color={AppColors.warning} />
              </View>
              <Text style={styles.menuText}>Centro de Alertas</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-analysis' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: AppColors.incomeSoft }]}>
                <Ionicons name="sparkles-outline" size={19} color={AppColors.income} />
              </View>
              <Text style={styles.menuText}>Análisis Inteligente IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/settings' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: AppColors.surfaceAlt }]}>
                <Ionicons name="settings-outline" size={19} color={AppColors.textSecondary} />
              </View>
              <Text style={styles.menuText}>Configuración</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={AppColors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Botón Cerrar Sesión */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color={AppColors.expense} />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </TouchableOpacity>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: AppColors.text,
    letterSpacing: -0.3,
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  profileCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: 22,
    borderWidth: 1,
    borderColor: AppColors.border,
    ...cardShadow,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: '#E2DCFF',
    marginBottom: 12,
  },
  avatarContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AppColors.primary,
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
    color: AppColors.text,
    marginBottom: 3,
  },
  userEmail: {
    fontSize: 13,
    color: AppColors.textSecondary,
    marginBottom: 12,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: AppColors.incomeSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.income,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuSection: {
    backgroundColor: AppColors.surface,
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 14,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: AppColors.border,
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
    color: AppColors.text,
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.border,
    marginLeft: 50,
  },
  logoutButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    height: 52,
    borderRadius: 16,
    backgroundColor: AppColors.expenseSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.expense,
  },
});
