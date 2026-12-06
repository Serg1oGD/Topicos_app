import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ResponsiveScreen } from '../../components/responsive-screen';
import {
  AppThemeColors,
  cardShadow,
  getCategoryMeta,
  heroShadow,
} from '../../constants/design';
import { useAppTheme } from '../../context/ThemeContext';
import { auth } from '../../services/firebaseConfig';
import { getUserTransactions } from '../../services/firestoreService';

interface CategoryGroup {
  category: string;
  total: number;
  percentage: number;
}

export default function StatsScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [categoryExpenses, setCategoryExpenses] = useState<CategoryGroup[]>([]);
  const [totalExpense, setTotalExpense] = useState(0);
  const [loading, setLoading] = useState(true);

  const calculateStats = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const transactions = await getUserTransactions(currentUser.uid, 200);
      const expenses = transactions.filter((t) => t.type === 'expense');

      const sumTotal = expenses.reduce((acc, curr) => acc + curr.amount, 0);
      setTotalExpense(sumTotal);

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
  }, []);

  useFocusEffect(
    useCallback(() => {
      void calculateStats();
    }, [calculateStats])
  );

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Estadísticas</Text>
        <Text style={styles.subtitle}>Distribución de tus gastos</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
          {/* Card Resumen Hero */}
          <View style={styles.summaryCard}>
            <View style={styles.cardDecor} />
            <View style={styles.summaryTopRow}>
              <Text style={styles.summaryLabel}>Gasto Total Registrado</Text>
              <View style={styles.catCountPill}>
                <Text style={styles.catCountText}>
                  {categoryExpenses.length}{' '}
                  {categoryExpenses.length === 1 ? 'categoría' : 'categorías'}
                </Text>
              </View>
            </View>
            <Text style={styles.summaryAmount}>
              ${totalExpense.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Desglose por Categoría</Text>

          {categoryExpenses.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="pie-chart-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>Sin gastos registrados</Text>
              <Text style={styles.emptyText}>
                Registra gastos para visualizar qué categorías consumen más de tu presupuesto.
              </Text>
            </View>
          ) : (
            categoryExpenses.map((item) => {
              const meta = getCategoryMeta(item.category, 'expense');
              return (
                <View key={item.category} style={styles.categoryCard}>
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryLeft}>
                      <View style={[styles.catIconBox, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.icon} size={18} color={meta.color} />
                      </View>
                      <View>
                        <Text style={styles.categoryName}>{item.category}</Text>
                        <Text style={styles.categoryAmount}>
                          ${item.total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.pctBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.pctText, { color: meta.color }]}>
                        {item.percentage.toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressBar,
                        { width: `${item.percentage}%`, backgroundColor: meta.color },
                      ]}
                    />
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    container: { paddingHorizontal: 20, paddingTop: 14 },
    header: { marginBottom: 16 },
    title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    subtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2, fontWeight: '500' },
    summaryCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 22,
      marginBottom: 22,
      overflow: 'hidden',
      ...heroShadow,
    },
    cardDecor: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      top: -50,
      right: -30,
    },
    summaryTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
    catCountPill: {
      backgroundColor: 'rgba(255,255,255,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
    },
    catCountText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    summaryAmount: {
      color: '#FFFFFF',
      fontSize: 32,
      fontWeight: '800',
      marginTop: 8,
      letterSpacing: -0.5,
    },
    sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 12 },
    categoryCard: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    categoryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    categoryLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    catIconBox: {
      width: 40,
      height: 40,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },
    categoryName: { fontSize: 15, fontWeight: '700', color: colors.text },
    categoryAmount: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginTop: 1 },
    pctBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
    },
    pctText: { fontSize: 13, fontWeight: '800' },
    progressBackground: {
      height: 8,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 4,
      overflow: 'hidden',
    },
    progressBar: { height: '100%', borderRadius: 4 },
    emptyContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 36,
      paddingHorizontal: 24,
      alignItems: 'center',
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
