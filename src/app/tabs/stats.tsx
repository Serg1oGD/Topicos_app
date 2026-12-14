import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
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
import {
  buildExpenseAnalysisReport,
  ExpensePeriod,
} from '../../services/expenseAnalysisService';
import { auth } from '../../services/firebaseConfig';
import {
  Budget,
  getUserBudgets,
  getUserTransactions,
  Transaction,
} from '../../services/firestoreService';

const PERIOD_OPTIONS: { key: ExpensePeriod; label: string }[] = [
  { key: 'month', label: 'Este mes' },
  { key: '30d', label: '30 días' },
  { key: 'all', label: 'Todo' },
];

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ExpenseAnalysisScreen() {
  const { colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [period, setPeriod] = useState<ExpensePeriod>('month');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [txs, userBudgets] = await Promise.all([
        getUserTransactions(currentUser.uid, 200),
        getUserBudgets(currentUser.uid),
      ]);
      setTransactions(txs);
      setBudgets(userBudgets);
    } catch (error) {
      console.error('Error al cargar análisis de gastos:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const report = useMemo(
    () => buildExpenseAnalysisReport(transactions, budgets, period),
    [transactions, budgets, period]
  );

  const maxDailySpend = useMemo(
    () => Math.max(1, ...report.dailySeries.map((d) => d.amount)),
    [report.dailySeries]
  );

  const openAssistantWithPrompt = (prompt: string) => {
    router.push({ pathname: '/ai-assistant', params: { prompt } } as any);
  };

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      {/* Header con logo nuevo */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <BrandLogo variant="analysis" size={42} showGlow />
          <View>
            <Text style={styles.title}>Análisis de Gastos</Text>
            <Text style={styles.subtitle}>Patrones, fugas, apuestas e inversiones</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.aiPillButton}
          onPress={() => openAssistantWithPrompt('Analiza mis gastos recientes y dime cómo optimizarlos')}
        >
          <Ionicons name="sparkles" size={14} color={colors.primary} />
          <Text style={styles.aiPillText}>IA</Text>
        </TouchableOpacity>
      </View>

      {/* Selector de Periodo */}
      <View style={styles.periodTrack}>
        {PERIOD_OPTIONS.map((opt) => {
          const active = period === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.periodChip, active && styles.periodChipActive]}
              onPress={() => setPeriod(opt.key)}
            >
              <Text style={[styles.periodText, active && styles.periodTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
          {/* Hero Resumen de Gastos */}
          <View style={styles.summaryCard}>
            <View style={styles.cardDecorOne} />
            <View style={styles.cardDecorTwo} />
            <View style={styles.summaryTopRow}>
              <Text style={styles.summaryLabel}>Gasto Total del Periodo</Text>
              <View style={styles.catCountPill}>
                <Text style={styles.catCountText}>
                  {report.expenseCount} {report.expenseCount === 1 ? 'gasto' : 'gastos'}
                </Text>
              </View>
            </View>
            <Text style={styles.summaryAmount}>{formatMoney(report.totalExpense)}</Text>

            <View style={styles.heroMetricsRow}>
              <View style={styles.heroMetricBox}>
                <Text style={styles.heroMetricLabel}>Promedio diario</Text>
                <Text style={styles.heroMetricValue}>{formatMoney(report.dailyAverage)}</Text>
              </View>
              <View style={styles.heroMetricDivider} />
              <View style={styles.heroMetricBox}>
                <Text style={styles.heroMetricLabel}>Proyección mes</Text>
                <Text style={styles.heroMetricValue}>
                  {formatMoney(report.projectedMonthlyExpense)}
                </Text>
              </View>
              <View style={styles.heroMetricDivider} />
              <View style={styles.heroMetricBox}>
                <Text style={styles.heroMetricLabel}>% de ingresos</Text>
                <Text style={styles.heroMetricValue}>
                  {report.expenseToIncomePct !== null
                    ? `${report.expenseToIncomePct.toFixed(0)}%`
                    : '—'}
                </Text>
              </View>
            </View>
          </View>

          {/* Barra apilada visual de distribución */}
          {report.categories.length > 0 && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitle}>Mapa de Distribución</Text>
                <TouchableOpacity onPress={() => router.push('/ai-analysis' as any)}>
                  <Text style={styles.linkText}>Diagnóstico IA</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.stackedBar}>
                {report.categories.map((cat) => {
                  const meta = getCategoryMeta(cat.category, 'expense', isDark);
                  return (
                    <View
                      key={cat.category}
                      style={[
                        styles.stackedSegment,
                        {
                          width: `${Math.max(3, cat.percentage)}%`,
                          backgroundColor: meta.color,
                        },
                      ]}
                    />
                  );
                })}
              </View>
              <View style={styles.legendWrap}>
                {report.categories.slice(0, 6).map((cat) => {
                  const meta = getCategoryMeta(cat.category, 'expense', isDark);
                  return (
                    <View key={cat.category} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: meta.color }]} />
                      <Text style={styles.legendText}>
                        {cat.category} ({cat.percentage.toFixed(0)}%)
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Gráfica de Ritmo Últimos 7 Días */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.cardTitle}>Ritmo últimos 7 días</Text>
              <Text style={styles.mutedHint}>Gasto diario</Text>
            </View>
            <View style={styles.chartRow}>
              {report.dailySeries.map((day) => {
                const heightPct = day.amount > 0 ? Math.max(10, (day.amount / maxDailySpend) * 100) : 6;
                return (
                  <View key={day.key} style={styles.barColumn}>
                    <Text style={styles.barValueLabel} numberOfLines={1}>
                      {day.amount > 0 ? `$${Math.round(day.amount)}` : ''}
                    </Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: day.amount === 0
                              ? colors.surfaceAlt
                              : day.isToday
                                ? colors.income
                                : colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barDayLabel, day.isToday && styles.barDayLabelToday]}>
                      {day.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Grid 2x2 de métricas clave */}
          <View style={styles.metricsGrid}>
            <View style={styles.metricTile}>
              <View style={[styles.metricIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="receipt-outline" size={17} color={colors.primary} />
              </View>
              <Text style={styles.metricLabel}>Ticket promedio</Text>
              <Text style={styles.metricValue}>{formatMoney(report.avgTicket)}</Text>
            </View>

            <View style={styles.metricTile}>
              <View style={[styles.metricIcon, { backgroundColor: colors.warningSoft }]}>
                <Ionicons name="cafe-outline" size={17} color={colors.warning} />
              </View>
              <Text style={styles.metricLabel}>Gastos hormiga ({report.smallExpenseCount})</Text>
              <Text style={styles.metricValue}>{formatMoney(report.smallExpenseTotal)}</Text>
            </View>

            <View style={styles.metricTile}>
              <View style={[styles.metricIcon, { backgroundColor: colors.expenseSoft }]}>
                <Ionicons name="flame-outline" size={17} color={colors.expense} />
              </View>
              <Text style={styles.metricLabel}>Mayor gasto</Text>
              <Text style={styles.metricValue} numberOfLines={1}>
                {report.maxExpense ? formatMoney(report.maxExpense.amount) : '$0.00'}
              </Text>
            </View>

            <View style={styles.metricTile}>
              <View style={[styles.metricIcon, { backgroundColor: colors.incomeSoft }]}>
                <Ionicons name="swap-vertical-outline" size={17} color={colors.income} />
              </View>
              <Text style={styles.metricLabel}>Flujo neto</Text>
              <Text
                style={[
                  styles.metricValue,
                  { color: report.netCashflow >= 0 ? colors.income : colors.expense },
                ]}
              >
                {report.netCashflow >= 0 ? '+' : ''}
                {formatMoney(report.netCashflow)}
              </Text>
            </View>
          </View>

          {/* Módulo de Apuestas e Inversiones */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.cardTitle}>Apuestas e Inversiones</Text>
              <TouchableOpacity
                onPress={() =>
                  openAssistantWithPrompt('Compárame cómo manejar apuestas vs inversiones con mi balance')
                }
              >
                <Text style={styles.linkText}>Consultar IA</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dualTopicRow}>
              <TouchableOpacity
                style={[styles.topicBox, { backgroundColor: colors.warningSoft }]}
                onPress={() =>
                  openAssistantWithPrompt('Ayúdame a calcular un bankroll seguro para apuestas')
                }
              >
                <View style={styles.topicHeader}>
                  <Ionicons name="dice-outline" size={16} color={colors.warning} />
                  <Text style={[styles.topicTitle, { color: colors.text }]}>Apuestas</Text>
                </View>
                <Text style={styles.topicValue}>
                  Apostado: {formatMoney(report.bettingAndInvesting.betting.totalStaked)}
                </Text>
                <Text style={styles.topicSub}>
                  Neto: {report.bettingAndInvesting.betting.netResult >= 0 ? '+' : ''}
                  {formatMoney(report.bettingAndInvesting.betting.netResult)} · Toca para estrategia
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.topicBox, { backgroundColor: colors.incomeSoft }]}
                onPress={() =>
                  openAssistantWithPrompt('¿Dónde me conviene invertir según mi balance actual?')
                }
              >
                <View style={styles.topicHeader}>
                  <Ionicons name="trending-up-outline" size={16} color={colors.income} />
                  <Text style={[styles.topicTitle, { color: colors.text }]}>Inversiones</Text>
                </View>
                <Text style={styles.topicValue}>
                  Invertido: {formatMoney(report.bettingAndInvesting.investing.totalInvested)}
                </Text>
                <Text style={styles.topicSub}>
                  Retornos: {formatMoney(report.bettingAndInvesting.investing.totalReturns)} · Simular
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Hallazgos Inteligentes */}
          <Text style={styles.sectionTitle}>Hallazgos del Periodo</Text>
          {report.insights.map((insight) => {
            const iconColor =
              insight.tone === 'danger'
                ? colors.expense
                : insight.tone === 'warning'
                  ? colors.warning
                  : insight.tone === 'positive'
                    ? colors.income
                    : colors.info;
            const iconBg =
              insight.tone === 'danger'
                ? colors.expenseSoft
                : insight.tone === 'warning'
                  ? colors.warningSoft
                  : insight.tone === 'positive'
                    ? colors.incomeSoft
                    : colors.infoSoft;
            const iconName =
              insight.tone === 'danger'
                ? 'alert-circle-outline'
                : insight.tone === 'warning'
                  ? 'warning-outline'
                  : insight.tone === 'positive'
                    ? 'checkmark-circle-outline'
                    : 'bulb-outline';

            return (
              <TouchableOpacity
                key={insight.id}
                style={styles.insightCard}
                activeOpacity={0.85}
                onPress={() =>
                  insight.assistantPrompt && openAssistantWithPrompt(insight.assistantPrompt)
                }
              >
                <View style={[styles.insightIconBox, { backgroundColor: iconBg }]}>
                  <Ionicons name={iconName} size={20} color={iconColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.insightTitle}>{insight.title}</Text>
                  <Text style={styles.insightDesc}>{insight.description}</Text>
                  {insight.assistantPrompt && (
                    <Text style={styles.insightCta}>Preguntar al asistente →</Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}

          {/* Desglose por Categoría */}
          <Text style={styles.sectionTitle}>Desglose por Categoría</Text>
          {report.categories.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="pie-chart-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>Sin gastos en este periodo</Text>
              <Text style={styles.emptyText}>
                Registra gastos en Movimientos o cambia el filtro superior para analizar tu historial.
              </Text>
            </View>
          ) : (
            report.categories.map((item) => {
              const meta = getCategoryMeta(item.category, 'expense', isDark);
              const overBudget = item.budgetLimit > 0 && item.total > item.budgetLimit;
              return (
                <TouchableOpacity
                  key={item.category}
                  style={styles.categoryCard}
                  activeOpacity={0.85}
                  onPress={() =>
                    openAssistantWithPrompt(`¿Cómo voy en ${item.category} y cómo puedo ahorrar ahí?`)
                  }
                >
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryLeft}>
                      <View style={[styles.catIconBox, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.icon} size={18} color={meta.color} />
                      </View>
                      <View style={{ flexShrink: 1 }}>
                        <Text style={styles.categoryName}>
                          {item.category}{' '}
                          <Text style={styles.categoryCount}>({item.count})</Text>
                        </Text>
                        <Text style={styles.categoryAmount}>
                          {formatMoney(item.total)}
                          {item.budgetLimit > 0
                            ? ` / Límite ${formatMoney(item.budgetLimit)}`
                            : ''}
                        </Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.pctBadge,
                        { backgroundColor: overBudget ? colors.expenseSoft : meta.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pctText,
                          { color: overBudget ? colors.expense : meta.color },
                        ]}
                      >
                        {item.percentage.toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${Math.min(100, item.percentage)}%`,
                          backgroundColor: overBudget ? colors.expense : meta.color,
                        },
                      ]}
                    />
                  </View>
                </TouchableOpacity>
              );
            })
          )}

          {/* Top Gastos Individuales */}
          {report.topExpenses.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Mayores Gastos del Periodo</Text>
              {report.topExpenses.map((tx, idx) => {
                const meta = getCategoryMeta(tx.category, 'expense', isDark);
                const dateLabel = formatDisplayDate(tx.date);
                return (
                  <View key={tx.id || `${tx.title}-${idx}`} style={styles.topExpenseRow}>
                    <View style={[styles.rankBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.rankText, { color: meta.color }]}>#{idx + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.topExpenseTitle} numberOfLines={1}>
                        {tx.title}
                      </Text>
                      <Text style={styles.topExpenseSub}>
                        {tx.category}
                        {dateLabel ? ` · ${dateLabel}` : ''}
                      </Text>
                    </View>
                    <Text style={styles.topExpenseAmount}>-{formatMoney(tx.amount)}</Text>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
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
      marginBottom: 14,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    title: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 1, fontWeight: '500' },
    aiPillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 14,
    },
    aiPillText: { fontSize: 12, fontWeight: '800', color: colors.primary },
    periodTrack: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      padding: 4,
      marginBottom: 16,
    },
    periodChip: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 12,
      alignItems: 'center',
    },
    periodChipActive: {
      backgroundColor: colors.surface,
      ...cardShadow,
    },
    periodText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    periodTextActive: { color: colors.primary, fontWeight: '700' },
    summaryCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 20,
      marginBottom: 16,
      overflow: 'hidden',
      ...heroShadow,
    },
    cardDecorOne: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      top: -50,
      right: -30,
    },
    cardDecorTwo: {
      position: 'absolute',
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: 'rgba(16, 217, 148, 0.18)',
      bottom: -30,
      left: -20,
    },
    summaryTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
    catCountPill: {
      backgroundColor: 'rgba(255,255,255,0.18)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
    },
    catCountText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    summaryAmount: {
      color: '#FFFFFF',
      fontSize: 32,
      fontWeight: '800',
      marginTop: 6,
      marginBottom: 14,
      letterSpacing: -0.5,
    },
    heroMetricsRow: {
      flexDirection: 'row',
      backgroundColor: 'rgba(255,255,255,0.13)',
      borderRadius: 16,
      paddingVertical: 10,
      paddingHorizontal: 8,
      alignItems: 'center',
    },
    heroMetricBox: { flex: 1, alignItems: 'center' },
    heroMetricLabel: { fontSize: 10, color: 'rgba(255,255,255,0.78)', fontWeight: '600' },
    heroMetricValue: { fontSize: 13, color: '#FFFFFF', fontWeight: '800', marginTop: 2 },
    heroMetricDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.2)' },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    cardTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
    linkText: { fontSize: 12, fontWeight: '700', color: colors.primary },
    mutedHint: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
    stackedBar: {
      flexDirection: 'row',
      height: 12,
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: colors.surfaceAlt,
      gap: 2,
      marginBottom: 12,
    },
    stackedSegment: { height: '100%', borderRadius: 4 },
    legendWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
    chartRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 120,
      gap: 6,
    },
    barColumn: {
      flex: 1,
      alignItems: 'center',
      height: '100%',
      justifyContent: 'flex-end',
    },
    barValueLabel: {
      fontSize: 9,
      color: colors.textSecondary,
      fontWeight: '700',
      marginBottom: 4,
    },
    barTrack: {
      width: '62%',
      height: 76,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    barFill: {
      width: '100%',
      borderRadius: 6,
    },
    barDayLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '600',
      marginTop: 6,
    },
    barDayLabelToday: { color: colors.income, fontWeight: '800' },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 16,
    },
    metricTile: {
      width: '48%',
      flexGrow: 1,
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    metricIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    metricLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
    metricValue: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 2 },
    dualTopicRow: { flexDirection: 'row', gap: 10 },
    topicBox: {
      flex: 1,
      borderRadius: 16,
      padding: 12,
    },
    topicHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    topicTitle: { fontSize: 13, fontWeight: '800' },
    topicValue: { fontSize: 13, fontWeight: '700', color: colors.text },
    topicSub: { fontSize: 11, color: colors.textSecondary, marginTop: 3, lineHeight: 15 },
    sectionTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 10,
      marginTop: 4,
    },
    insightCard: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
      ...cardShadow,
    },
    insightIconBox: {
      width: 40,
      height: 40,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },
    insightTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 3 },
    insightDesc: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
    insightCta: { fontSize: 11, fontWeight: '700', color: colors.primary, marginTop: 6 },
    categoryCard: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 15,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    categoryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    categoryLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      marginRight: 8,
    },
    catIconBox: {
      width: 40,
      height: 40,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },
    categoryName: { fontSize: 15, fontWeight: '700', color: colors.text },
    categoryCount: { fontSize: 12, fontWeight: '500', color: colors.textMuted },
    categoryAmount: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginTop: 2 },
    pctBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
    pctText: { fontSize: 12, fontWeight: '800' },
    progressBackground: {
      height: 8,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 4,
      overflow: 'hidden',
    },
    progressBar: { height: '100%', borderRadius: 4 },
    topExpenseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 13,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    rankBadge: {
      width: 34,
      height: 34,
      borderRadius: 11,
      justifyContent: 'center',
      alignItems: 'center',
    },
    rankText: { fontSize: 12, fontWeight: '800' },
    topExpenseTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
    topExpenseSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
    topExpenseAmount: { fontSize: 14, fontWeight: '800', color: colors.expense },
    emptyContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 32,
      paddingHorizontal: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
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
