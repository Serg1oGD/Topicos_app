import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import { auth } from '../../services/firebaseConfig';
import { getUserTransactions, Transaction } from '../../services/firestoreService';

interface CategoryGroup {
  category: string;
  total: number;
  percentage: number;
}

export default function StatsScreen() {
  const [categoryExpenses, setCategoryExpenses] = useState<CategoryGroup[]>([]);
  const [totalExpense, setTotalExpense] = useState(0);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      calculateStats();
    }, [])
  );

  const calculateStats = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    try {
      setLoading(true);
      const transactions = await getUserTransactions(currentUser.uid, 200);
      const expenses = transactions.filter((t) => t.type === 'expense');

      const sumTotal = expenses.reduce((acc, curr) => acc + curr.amount, 0);
      setTotalExpense(sumTotal);

      // Agrupar por categoría
      const grouped: { [key: string]: number } = {};
      expenses.forEach((t) => {
        grouped[t.category] = (grouped[t.category] || 0) + t.amount;
      });

      const result: CategoryGroup[] = Object.keys(grouped).map((cat) => ({
        category: cat,
        total: grouped[cat],
        percentage: sumTotal > 0 ? (grouped[cat] / sumTotal) * 100 : 0,
      }));

      result.sort((a, b) => b.total - a.total);
      setCategoryExpenses(result);
    } catch (error) {
      console.error('Error al calcular estadísticas:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveScreen
      backgroundColor="#F8F9FA"
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <Text style={styles.title}>Estadísticas de Gastos</Text>

      {loading ? (
        <ActivityIndicator size="large" color="#5E42E2" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          {/* Card Resumen */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Gasto Total Registrado</Text>
            <Text style={styles.summaryAmount}>
              ${totalExpense.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Gastos por Categoría</Text>

          {categoryExpenses.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="pie-chart-outline" size={48} color="#C7C7CC" />
              <Text style={styles.emptyText}>Sin gastos registrados para analizar.</Text>
            </View>
          ) : (
            categoryExpenses.map((item) => (
              <View key={item.category} style={styles.categoryCard}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryName}>{item.category}</Text>
                  <Text style={styles.categoryAmount}>
                    ${item.total.toFixed(2)} ({item.percentage.toFixed(1)}%)
                  </Text>
                </View>
                {/* Barra de progreso */}
                <View style={styles.progressBackground}>
                  <View style={[styles.progressBar, { width: `${item.percentage}%` }]} />
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 16 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 16 },
  summaryCard: {
    backgroundColor: '#5E42E2',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  summaryLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  summaryAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: 'bold', marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 12 },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EFEFF4',
  },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  categoryName: { fontSize: 14, fontWeight: '600', color: '#1C1C1E' },
  categoryAmount: { fontSize: 13, fontWeight: 'bold', color: '#5E42E2' },
  progressBackground: { height: 8, backgroundColor: '#EFEFF4', borderRadius: 4, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: '#5E42E2', borderRadius: 4 },
  emptyContainer: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#8E8E93', marginTop: 10, fontSize: 14 },
});