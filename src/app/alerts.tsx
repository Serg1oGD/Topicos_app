import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow } from '../constants/design';
import { useAppTheme } from '../context/ThemeContext';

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
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const getIconConfig = (type: NotificationItem['type']) => {
    switch (type) {
      case 'warning':
        return { name: 'warning-outline' as const, color: colors.expense, bg: colors.expenseSoft };
      case 'info':
        return { name: 'sparkles-outline' as const, color: colors.primary, bg: colors.primarySoft };
      case 'success':
        return { name: 'checkmark-circle-outline' as const, color: colors.income, bg: colors.incomeSoft };
    }
  };

  return (
    <ResponsiveScreen backgroundColor={colors.background}>
      {/* Encabezado */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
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
    listContainer: {
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 24,
    },
    notificationCard: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 15,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    unreadCard: {
      borderColor: colors.primaryLight,
      backgroundColor: colors.primarySoft,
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
      backgroundColor: colors.primary,
    },
    title: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      flexShrink: 1,
    },
    time: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '500',
    },
    message: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
  });
