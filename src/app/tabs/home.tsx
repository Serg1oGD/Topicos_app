import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BrandLogo } from '../../components/BrandLogo';
import { ResponsiveScreen } from '../../components/responsive-screen';
import {
  AppThemeColors,
  cardShadow,
  formatDisplayDate,
  getCategoryMeta,
  heroShadow,
} from '../../constants/design';
import { useAppTheme } from '../../context/ThemeContext';
import { auth } from '../../services/firebaseConfig';
import {
  getUserFinancialSummary,
  Transaction,
} from '../../services/firestoreService';
import {
  getGoalsSummary,
  loadGoals,
  SavingsGoal,
} from '../../services/savingsGoalsService';

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [balance, setBalance] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFinancialData = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [summary, userGoals] = await Promise.all([
        getUserFinancialSummary(currentUser.uid),
        loadGoals(currentUser.uid),
      ]);
      setBalance(summary.balance);
      setTotalIncome(summary.totalIncome);
      setTotalExpense(summary.totalExpense);
      setTransactions(summary.recentTransactions);
      setGoals(userGoals);
    } catch (error) {
      console.error('Error al cargar datos del dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFinancialData();
    }, [loadFinancialData])
  );

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const displayName = auth.currentUser?.displayName || auth.currentUser?.email || 'Usuario';
  const savingsRate =
    totalIncome > 0 ? Math.max(-99, ((totalIncome - totalExpense) / totalIncome) * 100) : null;
  const goalsSummary = getGoalsSummary(goals);
  const featuredGoal = goals.find((g) => g.currentAmount < g.targetAmount) ?? goals[0] ?? null;
  const featuredPct =
    featuredGoal && featuredGoal.targetAmount > 0
      ? Math.min((featuredGoal.currentAmount / featuredGoal.targetAmount) * 100, 100)
      : 0;

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userBlock}>
          <BrandLogo variant="brand" size={44} showGlow />
          <View style={{ flex: 1 }}>
            <View style={styles.brandRow}>
              <Text style={styles.brandTitle}>ControlFin</Text>
              <View style={styles.brandPill}>
                <Text style={styles.brandPillText}>PRO</Text>
              </View>
            </View>
            <Text style={styles.userName} numberOfLines={1}>
              Hola, {displayName}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.aiHeaderButton}
            onPress={() => router.push('/ai-assistant' as any)}
          >
            <BrandLogo variant="assistant" size={38} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => router.push('/settings' as any)}
          >
            <Ionicons name="settings-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tarjeta Hero de Balance General */}
      <View style={styles.balanceCard}>
        <View style={styles.cardDecorOne} />
        <View style={styles.cardDecorTwo} />
        <View style={styles.cardDecorThree} />

        <View style={styles.balanceHeaderRow}>
          <Text style={styles.balanceLabel}>Balance Disponible</Text>
          <View style={styles.balancePillsRow}>
            {savingsRate !== null && (
              <View style={styles.savingsPill}>
                <Ionicons name="pulse" size={11} color="#6EE7B7" />
                <Text style={styles.savingsPillText}>
                  Ahorro {savingsRate.toFixed(0)}%
                </Text>
              </View>
            )}
            <View style={styles.currencyPill}>
              <Text style={styles.currencyPillText}>MXN</Text>
            </View>
          </View>
        </View>

        <Text style={styles.balanceAmount}>
          ${balance.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </Text>

        {goalsSummary.totalSaved > 0 && (
          <TouchableOpacity
            style={styles.reservedGoalsPill}
            activeOpacity={0.8}
            onPress={() => router.push('/goals' as any)}
          >
            <Ionicons name="flag" size={12} color="#E9D5FF" />
            <Text style={styles.reservedGoalsText}>
              Apartado en metas: -$
              {goalsSummary.totalSaved.toLocaleString('es-MX', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.rowStats}>
          <View style={styles.statItem}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.22)' }]}>
              <Ionicons name="arrow-down" size={15} color="#6EE7B7" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.statLabel}>Ingresos</Text>
              <Text style={styles.statIncomeValue} numberOfLines={1}>
                +${totalIncome.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.22)' }]}>
              <Ionicons name="arrow-up" size={15} color="#FCA5A5" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.statLabel}>Gastos</Text>
              <Text style={styles.statExpenseValue} numberOfLines={1}>
                -${totalExpense.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Accesos Rápidos */}
      <View style={styles.quickActionsRow}>
        <TouchableOpacity
          style={styles.quickActionItem}
          onPress={() => router.push('/tabs/add' as any)}
        >
          <View style={[styles.quickActionIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="add" size={22} color={colors.primary} />
          </View>
          <Text style={styles.quickActionLabel} numberOfLines={1}>Nuevo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionItem}
          onPress={() => router.push('/goals' as any)}
        >
          <View style={[styles.quickActionIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="flag-outline" size={20} color="#EC4899" />
          </View>
          <Text style={styles.quickActionLabel} numberOfLines={1}>Metas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionItem}
          onPress={() => router.push('/tabs/budget' as any)}
        >
          <View style={[styles.quickActionIcon, { backgroundColor: colors.incomeSoft }]}>
            <Ionicons name="pie-chart-outline" size={20} color={colors.income} />
          </View>
          <Text style={styles.quickActionLabel} numberOfLines={1}>Presupuesto</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionItem}
          onPress={() => router.push('/tabs/stats' as any)}
        >
          <View style={[styles.quickActionIcon, { backgroundColor: colors.infoSoft }]}>
            <Ionicons name="analytics-outline" size={20} color={colors.info} />
          </View>
          <Text style={styles.quickActionLabel} numberOfLines={1}>Análisis</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionItem}
          onPress={() => router.push('/ai-assistant' as any)}
        >
          <View style={[styles.quickActionIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.quickActionLabel} numberOfLines={1}>Asistente</Text>
        </TouchableOpacity>
      </View>

      {/* Tarjeta de Análisis de Gastos */}
      <TouchableOpacity
        style={styles.analysisPreviewCard}
        activeOpacity={0.85}
        onPress={() => router.push('/tabs/stats' as any)}
      >
        <BrandLogo variant="analysis" size={40} />
        <View style={{ flex: 1 }}>
          <View style={styles.goalsPreviewTopRow}>
            <Text style={styles.goalsPreviewTitle}>Análisis de Gastos</Text>
            <Text style={styles.goalsPreviewLink}>Explorar</Text>
          </View>
          <Text style={styles.goalsPreviewSub} numberOfLines={1}>
            {totalExpense > 0
              ? `Gasto acumulado: $${totalExpense.toLocaleString('es-MX', { maximumFractionDigits: 0 })} · Revisa fugas, apuestas e inversiones`
              : 'Visualiza categorías, ritmo diario, apuestas e inversiones'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      {/* Resumen rápido de Metas y Ahorros */}
      <TouchableOpacity
        style={styles.goalsPreviewCard}
        activeOpacity={0.85}
        onPress={() => router.push('/goals' as any)}
      >
        <View style={styles.goalsPreviewLeft}>
          <View style={styles.goalsIconCircle}>
            <Ionicons name="flag" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.goalsPreviewTopRow}>
              <Text style={styles.goalsPreviewTitle} numberOfLines={1}>
                {featuredGoal ? `Meta: ${featuredGoal.name}` : 'Metas y Ahorros'}
              </Text>
              <Text style={styles.goalsPreviewLink}>
                {goals.length > 0 ? `${goals.length} ${goals.length === 1 ? 'meta' : 'metas'}` : 'Crear meta'}
              </Text>
            </View>
            {featuredGoal ? (
              <>
                <View style={styles.goalsMiniTrack}>
                  <View style={[styles.goalsMiniFill, { width: `${featuredPct}%` }]} />
                </View>
                <Text style={styles.goalsPreviewSub} numberOfLines={1}>
                  ${featuredGoal.currentAmount.toLocaleString('es-MX', { maximumFractionDigits: 0 })} / $
                  {featuredGoal.targetAmount.toLocaleString('es-MX', { maximumFractionDigits: 0 })} · Total ahorrado: $
                  {goalsSummary.totalSaved.toLocaleString('es-MX', { maximumFractionDigits: 0 })}
                </Text>
              </>
            ) : (
              <Text style={styles.goalsPreviewSub} numberOfLines={1}>
                Aparta dinero para un producto o meta y sigue tu avance.
              </Text>
            )}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      {/* Sección de Movimientos Recientes */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Movimientos Recientes</Text>
        <TouchableOpacity style={styles.reloadButton} onPress={loadFinancialData}>
          <Ionicons name="reload-outline" size={16} color={colors.primary} />
          <Text style={styles.reloadText}>Actualizar</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id || Math.random().toString()}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="wallet-outline" size={34} color={colors.primary} />
            </View>
            <Text style={styles.emptyText}>No hay transacciones registradas aún</Text>
            <Text style={styles.emptySubtext}>
              Registra tu primer ingreso o gasto para ver tu resumen aquí.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isIncome = item.type === 'income';
          const meta = getCategoryMeta(item.category, item.type);
          const dateText = formatDisplayDate(item.date);
          return (
            <View style={styles.transactionItem}>
              <View style={[styles.transactionIconBox, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={20} color={meta.color} />
              </View>
              <View style={styles.transactionDetails}>
                <Text style={styles.transactionTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.transactionCategory}>
                  {item.category}
                  {dateText ? ` · ${dateText}` : ''}
                </Text>
              </View>
              <Text
                style={[
                  styles.transactionAmount,
                  { color: isIncome ? colors.income : colors.text },
                ]}
              >
                {isIncome ? '+' : '-'}${item.amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          );
        }}
      />
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: 20,
      paddingTop: 14,
    },
    loaderContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 18,
    },
    userBlock: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: 12,
      gap: 12,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    brandTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.primary,
      letterSpacing: 0.2,
    },
    brandPill: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    brandPillText: {
      fontSize: 9,
      fontWeight: '800',
      color: colors.primary,
    },
    userName: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    aiHeaderButton: {
      width: 40,
      height: 40,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    profileButton: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    balanceCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 22,
      marginBottom: 18,
      overflow: 'hidden',
      ...heroShadow,
    },
    cardDecorOne: {
      position: 'absolute',
      width: 170,
      height: 170,
      borderRadius: 85,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      top: -60,
      right: -40,
    },
    cardDecorTwo: {
      position: 'absolute',
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: 'rgba(255, 255, 255, 0.06)',
      bottom: -45,
      left: -30,
    },
    cardDecorThree: {
      position: 'absolute',
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor: 'rgba(16, 217, 148, 0.16)',
      top: 26,
      right: 60,
    },
    balanceHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    balanceLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: 'rgba(255, 255, 255, 0.82)',
    },
    balancePillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    savingsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(16, 185, 129, 0.24)',
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 10,
    },
    savingsPillText: {
      color: '#A7F3D0',
      fontSize: 11,
      fontWeight: '700',
    },
    currencyPill: {
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    currencyPillText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    balanceAmount: {
      fontSize: 34,
      fontWeight: '800',
      color: '#FFFFFF',
      marginBottom: 10,
      letterSpacing: -0.6,
    },
    reservedGoalsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      backgroundColor: 'rgba(255, 255, 255, 0.14)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      marginBottom: 14,
    },
    reservedGoalsText: {
      fontSize: 12,
      fontWeight: '600',
      color: 'rgba(255, 255, 255, 0.9)',
    },
    rowStats: {
      flexDirection: 'row',
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 10,
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    statItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    statIconBox: {
      width: 32,
      height: 32,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    statDivider: {
      width: 1,
      height: 30,
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      marginHorizontal: 6,
    },
    statLabel: {
      fontSize: 11,
      color: 'rgba(255, 255, 255, 0.78)',
      fontWeight: '500',
    },
    statIncomeValue: {
      fontSize: 14,
      fontWeight: '700',
      color: '#6EE7B7',
    },
    statExpenseValue: {
      fontSize: 14,
      fontWeight: '700',
      color: '#FECACA',
    },
    quickActionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 12,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    quickActionItem: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    quickActionIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    quickActionLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.text,
    },
    goalsPreviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
      ...cardShadow,
    },
    analysisPreviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
      ...cardShadow,
    },
    goalsPreviewLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    goalsIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    goalsPreviewTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    goalsPreviewTitle: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    goalsPreviewLink: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    goalsMiniTrack: {
      height: 6,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 3,
      overflow: 'hidden',
      marginBottom: 4,
    },
    goalsMiniFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 3,
    },
    goalsPreviewSub: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    reloadButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    reloadText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    listContainer: {
      paddingBottom: 24,
    },
    transactionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    transactionIconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    transactionDetails: {
      flex: 1,
      marginRight: 8,
    },
    transactionTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 2,
    },
    transactionCategory: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    transactionAmount: {
      fontSize: 15,
      fontWeight: '800',
    },
    emptyContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 32,
      paddingHorizontal: 24,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 4,
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 22,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    emptyText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    emptySubtext: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
      textAlign: 'center',
      lineHeight: 18,
    },
  });
