import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'warning' | 'info' | 'success';
  read: boolean;
}

const NOTIFICATIONS: NotificationItem[] = [
  {
    id: '1',
    title: 'Presupuesto excedido',
    message: 'Has superado el límite asignado para la categoría Entretenimiento.',
    time: 'Hace 10 min',
    type: 'warning',
    read: false,
  },
  {
    id: '2',
    title: 'Sugerencia de Ahorro',
    message: 'La IA ha detectado un patrón de gasto inusual esta semana.',
    time: 'Hace 2 horas',
    type: 'info',
    read: false,
  },
  {
    id: '3',
    title: 'Ingreso registrado',
    message: 'Se ha abonado exitosamente el registro de Sueldo por $8,000.00.',
    time: 'Ayer',
    type: 'success',
    read: true,
  },
];

export default function NotificationsScreen() {
  const getIconConfig = (type: NotificationItem['type']) => {
    switch (type) {
      case 'warning':
        return { name: 'warning-outline' as const, color: '#FF3B30', bg: '#FF3B3015' };
      case 'info':
        return { name: 'sparkles-outline' as const, color: '#5E42E2', bg: '#5E42E215' };
      case 'success':
        return { name: 'checkmark-circle-outline' as const, color: '#34C759', bg: '#34C75915' };
    }
  };

  return (
    <ResponsiveScreen backgroundColor="#FFFFFF">
      {/* Encabezado */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Centro de Alertas</Text>
        <View style={{ width: 32 }} />
      </View>

      <FlatList
        data={NOTIFICATIONS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const config = getIconConfig(item.type);
          return (
            <View style={[styles.notificationCard, !item.read && styles.unreadCard]}>
              <View style={[styles.iconCircle, { backgroundColor: config.bg }]}>
                <Ionicons name={config.name} size={22} color={config.color} />
              </View>

              <View style={styles.content}>
                <View style={styles.topRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.time}>{item.time}</Text>
                </View>
                <Text style={styles.message}>{item.message}</Text>
              </View>
            </View>
          );
        }}
      />
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  backButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  unreadCard: {
    borderColor: '#5E42E250',
    backgroundColor: '#F4F1FF',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  time: {
    fontSize: 11,
    color: '#8E8E93',
  },
  message: {
    fontSize: 12,
    color: '#636366',
    lineHeight: 16,
  },
});