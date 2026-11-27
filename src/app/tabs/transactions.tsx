import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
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
import { auth } from '../../services/firebaseConfig';
import {
  deleteTransaction,
  getUserTransactions,
  Transaction,
} from '../../services/firestoreService';

export default function TransactionsScreen() {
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
            } catch (error) {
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
      backgroundColor="#F8F9FA"
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Historial de Movimientos</Text>
      </View>

      {/* Filtros */}
      <View style={styles.filterContainer}>
        {(['all', 'income', 'expense'] as const).map((type) => (
          <TouchableOpacity
            key={type}
            style={[styles.filterChip, filter === type && styles.activeChip]}
            onPress={() => setFilter(type)}
          >
            <Text style={[styles.filterText, filter === type && styles.activeFilterText]}>
              {type === 'all' ? 'Todos' : type === 'income' ? 'Ingresos' : 'Gastos'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#5E42E2" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filteredTransactions}
          keyExtractor={(item) => item.id || Math.random().toString()}
          contentContainerStyle={{ paddingBottom: 20 }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="receipt-outline" size={48} color="#C7C7CC" />
              <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isIncome = item.type === 'income';
            return (
              <View style={styles.itemRow}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: isIncome ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.15)' },
                  ]}
                >
                  <Ionicons
                    name={isIncome ? 'arrow-down' : 'arrow-up'}
                    size={18}
                    color={isIncome ? '#34C759' : '#FF3B30'}
                  />
                </View>
                <View style={styles.details}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemCategory}>{item.category}</Text>
                </View>
                <View style={styles.rightSection}>
                  <Text style={[styles.amount, { color: isIncome ? '#34C759' : '#1C1C1E' }]}>
                    {isIncome ? '+' : '-'}${item.amount.toFixed(2)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => item.id && handleDelete(item.id, item.title)}
                    style={styles.deleteButton}
                  >
                    <Ionicons name="trash-outline" size={16} color="#FF3B30" />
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

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 16 },
  header: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E' },
  filterContainer: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#EFEFF4',
  },
  activeChip: { backgroundColor: '#5E42E2' },
  filterText: { fontSize: 13, fontWeight: '600', color: '#8E8E93' },
  activeFilterText: { color: '#FFFFFF' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EFEFF4',
  },
  iconBox: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  details: { flex: 1 },
  itemTitle: { fontSize: 15, fontWeight: '600', color: '#1C1C1E' },
  itemCategory: { fontSize: 12, color: '#8E8E93' },
  rightSection: { alignItems: 'flex-end', gap: 4 },
  amount: { fontSize: 15, fontWeight: 'bold' },
  deleteButton: { padding: 2 },
  emptyContainer: { alignItems: 'center', marginTop: 50 },
  emptyText: { color: '#8E8E93', marginTop: 10, fontSize: 14 },
});