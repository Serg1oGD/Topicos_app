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
import { auth } from '../../services/firebaseConfig';

export default function ProfileScreen() {
  const currentUser = auth.currentUser;

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } finally {
      router.replace('/auth/login' as any);
    }
  };

  return (
    <ResponsiveScreen backgroundColor="#FFFFFF" edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mi Perfil</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Avatar e Información de Usuario */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <Ionicons name="person" size={36} color="#FFFFFF" />
          </View>
          <Text style={styles.userName}>
            {currentUser?.displayName || 'Usuario ControlFin'}
          </Text>
          <Text style={styles.userEmail}>
            {currentUser?.email || 'Sin sesión activa'}
          </Text>
        </View>

        {/* Sección de Menú Principal */}
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-assistant' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#5E42E215' }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color="#5E42E2" />
              </View>
              <Text style={styles.menuText}>Asistente Financiero IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/tabs/budget' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#5E42E215' }]}>
                <Ionicons name="pie-chart-outline" size={20} color="#5E42E2" />
              </View>
              <Text style={styles.menuText}>Presupuesto mensual</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/alerts' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#FF950015' }]}>
                <Ionicons name="notifications-outline" size={20} color="#FF9500" />
              </View>
              <Text style={styles.menuText}>Centro de Alertas</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/ai-analysis' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#34C75915' }]}>
                <Ionicons name="sparkles-outline" size={20} color="#34C759" />
              </View>
              <Text style={styles.menuText}>Análisis Inteligente IA</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/settings' as any)}>
            <View style={styles.menuLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#8E8E9315' }]}>
                <Ionicons name="settings-outline" size={20} color="#8E8E93" />
              </View>
              <Text style={styles.menuText}>Configuración</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" />
          </TouchableOpacity>
        </View>

        {/* Botón Cerrar Sesión */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={20} color="#FF3B30" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </TouchableOpacity>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#5E42E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 13,
    color: '#8E8E93',
  },
  menuSection: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  logoutButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    height: 50,
    borderRadius: 12,
    backgroundColor: '#FF3B3010',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FF3B30',
  },
});