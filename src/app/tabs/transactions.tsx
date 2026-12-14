import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import {
  AppThemeColors,
  cardShadow,
  formatDisplayDate,
  getCategoryMeta,
} from '../../constants/design';
import { useAppTheme } from '../../context/ThemeContext';
import { auth } from '../../services/firebaseConfig';
import {
  deleteTransaction,
  getUserTransactions,
  Transaction,
} from '../../services/firestoreService';

export default function TransactionsScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    try {
      setLoading(true);
      const data = await getUserTransactions(currentUser.uid, 100);
      setTransactions(data);
    } catch (error) {
      console.error('Error al obtener movimientos:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchTransactions();
    }, [])
  );

  const handleDelete = (id: string, title: string) => {
    Alert.alert(
      'Eliminar Movimiento',
      `¿Estás seguro de que deseas eliminar "${title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTransaction(id);
              fetchTransactions();
            } catch {
              Alert.alert('Error', 'No se pudo eliminar el movimiento.');
            }
          },
        },
      ]
    );
  };

  const filteredTransactions = transactions.filter((t) => {
    if (filter === 'income') return t.type === 'income';
    if (filter === 'expense') return t.type === 'expense';
    return true;
  });

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Movimientos</Text>
          <Text style={styles.subtitle}>
            {filteredTransactions.length}{' '}
            {filteredTransactions.length === 1 ? 'registro' : 'registros'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/tabs/add' as any)}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Nuevo</Text>
        </TouchableOpacity>
      </View>

      {/* Filtros segmentados */}
      <View style={styles.filterTrack}>
        {(['all', 'income', 'expense'] as const).map((type) => {
          const active = filter === type;
          return (
            <TouchableOpacity
              key={type}
              style={[styles.filterChip, active && styles.activeChip]}
              onPress={() => setFilter(type)}
            >
              <Text style={[styles.filterText, active && styles.activeFilterText]}>
                {type === 'all' ? 'Todos' : type === 'income' ? 'Ingresos' : 'Gastos'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filteredTransactions}
          keyExtractor={(item) => item.id || Math.random().toString()}
          contentContainerStyle={{ paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="receipt-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>Sin movimientos aún</Text>
              <Text style={styles.emptyText}>
                Tus ingresos y gastos aparecerán organizados en esta lista.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isIncome = item.type === 'income';
            const meta = getCategoryMeta(item.category, item.type);
            const dateText = formatDisplayDate(item.date);
            return (
              <View style={styles.itemRow}>
                <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                  <Ionicons name={meta.icon} size={20} color={meta.color} />
                </View>
                <View style={styles.details}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemCategory}>
                    {item.category}
                    {dateText ? ` · ${dateText}` : ''}
                  </Text>
                </View>
                <View style={styles.rightSection}>
                  <Text
                    style={[
                      styles.amount,
                      { color: isIncome ? colors.income : colors.text },
                    ]}
                  >
                    {isIncome ? '+' : '-'}${item.amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </Text>
                  <TouchableOpacity
                    onPress={() => item.id && handleDelete(item.id, item.title)}
                    style={styles.deleteButton}
                  >
                    <Ionicons name="trash-outline" size={15} color={colors.expense} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    container: { paddingHorizontal: 20, paddingTop: 14 },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    subtitle: { fontSize: 12, color: colors.textSecondary, fontWeight: '500', marginTop: 2 },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: 14,
      gap: 4,
    },
    addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
    filterTrack: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      padding: 4,
      marginBottom: 16,
    },
    filterChip: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 12,
      alignItems: 'center',
    },
    activeChip: {
      backgroundColor: colors.surface,
      ...cardShadow,
    },
    filterText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    activeFilterText: { color: colors.primary, fontWeight: '700' },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: 14,
      borderRadius: 18,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    details: { flex: 1, marginRight: 8 },
    itemTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 },
    itemCategory: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
    rightSection: { alignItems: 'flex-end', gap: 6 },
    amount: { fontSize: 15, fontWeight: '800' },
    deleteButton: {
      backgroundColor: colors.expenseSoft,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    emptyContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 36,
      paddingHorizontal: 24,
      alignItems: 'center',
      marginTop: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyIconCircle: {
      width: 60,
      height: 60,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 },
    emptyText: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  });
