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
import { AppColors, cardShadow } from '../constants/design';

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
        return { name: 'warning-outline' as const, color: AppColors.expense, bg: AppColors.expenseSoft };
      case 'info':
        return { name: 'sparkles-outline' as const, color: AppColors.primary, bg: AppColors.primarySoft };
      case 'success':
        return { name: 'checkmark-circle-outline' as const, color: AppColors.income, bg: AppColors.incomeSoft };
    }
  };

  return (
    <ResponsiveScreen backgroundColor={AppColors.background}>
      {/* Encabezado */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Centro de Alertas</Text>
        <View style={{ width: 38 }} />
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
                  <View style={styles.titleRow}>
                    {!item.read && <View style={styles.unreadDot} />}
                    <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
                  </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: AppColors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: AppColors.text,
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 24,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: AppColors.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
    ...cardShadow,
  },
  unreadCard: {
    borderColor: '#D9D0FF',
    backgroundColor: '#FAF8FF',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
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
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: AppColors.primary,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.text,
    flexShrink: 1,
  },
  time: {
    fontSize: 11,
    color: AppColors.textMuted,
    fontWeight: '500',
  },
  message: {
    fontSize: 13,
    color: AppColors.textSecondary,
    lineHeight: 18,
  },
});
