import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

// Tipos para las transacciones
type TransactionType = 'expense' | 'income';

interface Transaction {
  id: string;
  concept: string;
  category: string;
  date: string;
  amount: number;
  type: TransactionType;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
}

// Datos de ejemplo basados en el mockup
const TRANSACTIONS_DATA: Transaction[] = [
  {
    id: '1',
    concept: 'Comida',
    category: 'Alimentación',
    date: '30 sep 2026',
    amount: -150.0,
    type: 'expense',
    icon: 'restaurant-outline',
    iconColor: '#FF3B30',
  },
  {
    id: '2',
    concept: 'Uber',
    category: 'Transporte',
    date: '30 sep 2026',
    amount: -120.0,
    type: 'expense',
    icon: 'car-outline',
    iconColor: '#5856D6',
  },
  {
    id: '3',
    concept: 'Sueldo',
    category: 'Ingresos',
    date: '29 sep 2026',
    amount: 8000.0,
    type: 'income',
    icon: 'cash-outline',
    iconColor: '#34C759',
  },
  {
    id: '4',
    concept: 'Netflix',
    category: 'Entretenimiento',
    date: '28 sep 2026',
    amount: -199.0,
    type: 'expense',
    icon: 'tv-outline',
    iconColor: '#FF9500',
  },
  {
    id: '5',
    concept: 'Luz',
    category: 'Servicios',
    date: '25 sep 2026',
    amount: -350.0,
    type: 'expense',
    icon: 'flash-outline',
    iconColor: '#007AFF',
  },
  {
    id: '6',
    concept: 'Universidad',
    category: 'Escuela',
    date: '20 sep 2026',
    amount: -1200.0,
    type: 'expense',
    icon: 'school-outline',
    iconColor: '#34C759',
  },
  {
    id: '7',
    concept: 'Cine',
    category: 'Entretenimiento',
    date: '18 sep 2026',
    amount: -250.0,
    type: 'expense',
    icon: 'film-outline',
    iconColor: '#FF9500',
  },
];

export default function TransactionsScreen() {
  const [activeFilter, setActiveFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Filtrar transacciones por búsqueda y pestaña activa
  const filteredTransactions = TRANSACTIONS_DATA.filter((item) => {
    const matchesFilter =
      activeFilter === 'all'
        ? true
        : activeFilter === 'expense'
        ? item.type === 'expense'
        : item.type === 'income';

    const matchesSearch =
      item.concept.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const renderTransactionItem = ({ item }: { item: Transaction }) => {
    const isExpense = item.type === 'expense';

    return (
      <View style={styles.transactionCard}>
        <View style={[styles.iconContainer, { backgroundColor: item.iconColor + '15' }]}>
          <Ionicons name={item.icon} size={22} color={item.iconColor} />
        </View>

        <View style={styles.transactionDetails}>
          <Text style={styles.conceptText}>{item.concept}</Text>
          <Text style={styles.categoryText}>{item.category}</Text>
        </View>

        <View style={styles.amountContainer}>
          <Text style={[styles.amountText, isExpense ? styles.expenseAmount : styles.incomeAmount]}>
            {isExpense ? `- $${Math.abs(item.amount).toFixed(2)}` : `+ $${item.amount.toFixed(2)}`}
          </Text>
          <Text style={styles.dateText}>{item.date}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Encabezado */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Movimientos</Text>
      </View>

      {/* 2. Filtros Superiores (Todos, Gastos, Ingresos) */}
      <View style={styles.filterTabsContainer}>
        <TouchableOpacity
          style={[styles.filterTab, activeFilter === 'all' && styles.activeFilterTab]}
          onPress={() => setActiveFilter('all')}
        >
          <Text style={[styles.filterTabText, activeFilter === 'all' && styles.activeFilterTabText]}>
            Todos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, activeFilter === 'expense' && styles.activeFilterTab]}
          onPress={() => setActiveFilter('expense')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeFilter === 'expense' && styles.activeFilterTabText,
            ]}
          >
            Gastos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, activeFilter === 'income' && styles.activeFilterTab]}
          onPress={() => setActiveFilter('income')}
        >
          <Text
            style={[
              styles.filterTabText,
              activeFilter === 'income' && styles.activeFilterTabText,
            ]}
          >
            Ingresos
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3. Barra de Búsqueda y Filtro adicional */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#8E8E93" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar movimientos..."
            placeholderTextColor="#B0B0B7"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.filterIconButton}>
          <Ionicons name="options-outline" size={20} color="#1C1C1E" />
        </TouchableOpacity>
      </View>

      {/* 4. Etiqueta de Mes */}
      <View style={styles.monthHeader}>
        <Text style={styles.monthTitle}>Septiembre 2026</Text>
      </View>

      {/* 5. Lista de Transacciones */}
      <FlatList
        data={filteredTransactions}
        keyExtractor={(item) => item.id}
        renderItem={renderTransactionItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={48} color="#C7C7CC" />
            <Text style={styles.emptyText}>No hay movimientos registrados</Text>
          </View>
        }
      />
    </SafeAreaView>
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
  filterTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: 14,
    marginBottom: 12,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  activeFilterTab: {
    backgroundColor: '#5E42E2', // Púrpura principal
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8E93',
  },
  activeFilterTabText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  searchSection: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1C1C1E',
  },
  filterIconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F2F2F7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthHeader: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  monthTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionDetails: {
    flex: 1,
  },
  conceptText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  categoryText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  expenseAmount: {
    color: '#FF3B30',
  },
  incomeAmount: {
    color: '#34C759',
  },
  dateText: {
    fontSize: 11,
    color: '#8E8E93',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 12,
  },
});