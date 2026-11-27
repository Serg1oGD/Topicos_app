import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import { auth } from '../../services/firebaseConfig';
import {
  getUserFinancialSummary,
  Transaction,
} from '../../services/firestoreService';

export default function HomeScreen() {
  const [balance, setBalance] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadFinancialData();
    }, [])
  );

  const loadFinancialData = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const summary = await getUserFinancialSummary(currentUser.uid);
      setBalance(summary.balance);
      setTotalIncome(summary.totalIncome);
      setTotalExpense(summary.totalExpense);
      setTransactions(summary.recentTransactions);
    } catch (error) {
      console.error('Error al cargar datos del dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#5E42E2" />
      </View>
    );
  }

  return (
    <ResponsiveScreen
      backgroundColor="#F8F9FA"
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={styles.welcomeText}>Hola,</Text>
          <Text style={styles.userName} numberOfLines={1}>
            {auth.currentUser?.displayName || auth.currentUser?.email || 'Usuario'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.aiHeaderButton}
            onPress={() => router.push('/ai-assistant' as any)}
          >
            <Ionicons name="sparkles" size={20} color="#5E42E2" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => router.push('/settings' as any)}
          >
            <Ionicons name="person-outline" size={22} color="#5E42E2" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tarjeta de Balance General */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Balance Total</Text>
        <Text style={styles.balanceAmount}>
          ${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
        </Text>

        <View style={styles.rowStats}>
          <View style={styles.statItem}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(52, 199, 89, 0.15)' }]}>
              <Ionicons name="arrow-down-outline" size={16} color="#34C759" />
            </View>
            <View>
              <Text style={styles.statLabel}>Ingresos</Text>
              <Text style={styles.statIncomeValue}>
                +${totalIncome.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(255, 59, 48, 0.15)' }]}>
              <Ionicons name="arrow-up-outline" size={16} color="#FF3B30" />
            </View>
            <View>
              <Text style={styles.statLabel}>Gastos</Text>
              <Text style={styles.statExpenseValue}>
                -${totalExpense.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Sección de Movimientos Recientes */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Movimientos Recientes</Text>
        <TouchableOpacity onPress={loadFinancialData}>
          <Ionicons name="reload-outline" size={18} color="#5E42E2" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id || Math.random().toString()}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="wallet-outline" size={48} color="#C7C7CC" />
            <Text style={styles.emptyText}>No hay transacciones registradas aún.</Text>
            <Text style={styles.emptySubtext}>Tus gastos e ingresos aparecerán aquí.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isIncome = item.type === 'income';
          return (
            <View style={styles.transactionItem}>
              <View
                style={[
                  styles.transactionIconBox,
                  { backgroundColor: isIncome ? 'rgba(52, 199, 89, 0.1)' : 'rgba(255, 59, 48, 0.1)' },
                ]}
              >
                <Ionicons
                  name={isIncome ? 'arrow-down-outline' : 'arrow-up-outline'}
                  size={20}
                  color={isIncome ? '#34C759' : '#FF3B30'}
                />
              </View>
              <View style={styles.transactionDetails}>
                <Text style={styles.transactionTitle}>{item.title}</Text>
                <Text style={styles.transactionCategory}>{item.category}</Text>
              </View>
              <Text
                style={[
                  styles.transactionAmount,
                  { color: isIncome ? '#34C759' : '#1C1C1E' },
                ]}
              >
                {isIncome ? '+' : '-'}${item.amount.toFixed(2)}
              </Text>
            </View>
          );
        }}
      />
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#5E42E215',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  balanceCard: {
    backgroundColor: '#5E42E2',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 8,
  },
  balanceLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 6,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  rowStats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statIncomeValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
  },
  statExpenseValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFB3B0',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  listContainer: {
    paddingBottom: 20,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EFEFF4',
  },
  transactionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  transactionCategory: {
    fontSize: 12,
    color: '#8E8E93',
  },
  transactionAmount: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#C7C7CC',
    marginTop: 4,
  },
});