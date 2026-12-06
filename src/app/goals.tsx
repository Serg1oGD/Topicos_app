import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow, heroShadow } from '../constants/design';
import { useAppTheme } from '../context/ThemeContext';
import { auth } from '../services/firebaseConfig';
import { getUserFinancialSummary } from '../services/firestoreService';
import {
  openStorePriceSearch,
  ProductPriceResult,
  saveCustomProductPrice,
  searchProductPricesWithLive,
} from '../services/productPriceService';
import {
  addGoal,
  deleteGoal,
  depositToGoal,
  getGoalsSummary,
  GOAL_CATEGORIES,
  GOAL_CATEGORY_META,
  GoalCategory,
  inferGoalCategory,
  loadGoals,
  SavingsGoal,
  updateGoal,
} from '../services/savingsGoalsService';

type FilterTab = 'all' | 'active' | 'completed';

const GOAL_TEMPLATES: { name: string; amount: number; category: GoalCategory }[] = [
  { name: 'iPhone 18 Pro Max', amount: 34999, category: 'Tecnología' },
  { name: 'Fondo de emergencia', amount: 15000, category: 'Emergencia' },
  { name: 'Laptop / PC', amount: 24999, category: 'Tecnología' },
  { name: 'Viaje de vacaciones', amount: 18000, category: 'Viaje' },
  { name: 'Consola / Setup', amount: 12000, category: 'Producto' },
];

const QUICK_DEPOSIT_AMOUNTS = [200, 500, 1000, 2000];

const TIMEFRAME_MONTHS = [3, 6, 12];

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function addMonthsToLabel(months: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' });
}

export default function GoalsScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const currentUser = auth.currentUser;

  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [userBalance, setUserBalance] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<FilterTab>('all');

  // Modal Crear / Editar Meta
  const [formModalVisible, setFormModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitialSaved, setGoalInitialSaved] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalCategory>('Producto');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  // Buscador de precios de productos para generar metas
  const [priceQuery, setPriceQuery] = useState('');
  const [searchingPrices, setSearchingPrices] = useState(false);
  const [priceResults, setPriceResults] = useState<ProductPriceResult[]>([]);
  const [hasSearchedPrices, setHasSearchedPrices] = useState(false);

  // Modal Abonar / Ajustar Ahorro
  const [depositModalVisible, setDepositModalVisible] = useState(false);
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositMode, setDepositMode] = useState<'add' | 'withdraw'>('add');
  const [savingDeposit, setSavingDeposit] = useState(false);

  const loadData = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) {
      setGoals([]);
      setUserBalance(0);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const [loadedGoals, summary] = await Promise.all([
        loadGoals(user.uid),
        getUserFinancialSummary(user.uid).catch(() => ({
          balance: 0,
          totalIncome: 0,
          totalExpense: 0,
          recentTransactions: [],
        })),
      ]);
      setGoals(loadedGoals);
      setUserBalance(summary.balance);
    } catch (error) {
      console.error('Error cargando metas:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const summary = useMemo(() => getGoalsSummary(goals), [goals]);

  const filteredGoals = useMemo(() => {
    if (filter === 'active') {
      return goals.filter((g) => g.currentAmount < g.targetAmount);
    }
    if (filter === 'completed') {
      return goals.filter((g) => g.currentAmount >= g.targetAmount);
    }
    return goals;
  }, [goals, filter]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalInitialSaved('');
    setGoalCategory('Producto');
    setGoalTargetDate('');
    setPriceQuery('');
    setPriceResults([]);
    setHasSearchedPrices(false);
    setFormModalVisible(true);
  };

  const openEditModal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(String(goal.targetAmount));
    setGoalInitialSaved(String(goal.currentAmount));
    setGoalCategory(goal.category);
    setGoalTargetDate(goal.targetDate || '');
    setPriceQuery('');
    setPriceResults([]);
    setHasSearchedPrices(false);
    setFormModalVisible(true);
  };

  const applyTemplate = (tpl: { name: string; amount: number; category: GoalCategory }) => {
    setGoalName(tpl.name);
    setGoalTarget(String(tpl.amount));
    setGoalCategory(tpl.category);
  };

  const handleSearchPrices = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? priceQuery ?? goalName).trim();
    if (!q) {
      setPriceResults([]);
      setHasSearchedPrices(false);
      return;
    }

    setSearchingPrices(true);
    setHasSearchedPrices(true);
    try {
      const results = await searchProductPricesWithLive(q, 6);
      setPriceResults(results);
    } catch (error) {
      console.error('Error buscando precios de productos:', error);
      setPriceResults([]);
    } finally {
      setSearchingPrices(false);
    }
  };

  const applyPriceResult = (item: ProductPriceResult) => {
    setGoalName(item.displayName);
    setGoalTarget(String(item.estimatedMxn));
    setGoalCategory(item.category);
  };

  const confirmAction = (title: string, message: string): Promise<boolean> => {
    if (Platform.OS === 'web') {
      return Promise.resolve(
        typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : true
      );
    }
    return new Promise((resolve) => {
      Alert.alert(title, message, [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continuar', onPress: () => resolve(true) },
      ]);
    });
  };

  const handleSaveForm = async () => {
    const cleanName = goalName.trim();
    const targetNum = parseFloat(goalTarget.replace(/,/g, ''));
    const savedNum = goalInitialSaved.trim() ? parseFloat(goalInitialSaved.replace(/,/g, '')) : 0;

    if (!cleanName) {
      Alert.alert('Nombre requerido', 'Escribe el producto u objetivo que quieres lograr.');
      return;
    }
    if (isNaN(targetNum) || targetNum <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un precio o monto objetivo mayor a 0.');
      return;
    }
    if (isNaN(savedNum) || savedNum < 0) {
      Alert.alert('Ahorro inválido', 'El monto ahorrado no puede ser negativo.');
      return;
    }

    const previousSaved = editingGoal ? editingGoal.currentAmount : 0;
    const addedToGoals = savedNum - previousSaved;
    if (addedToGoals > 0 && addedToGoals > userBalance) {
      const proceed = await confirmAction(
        'Balance insuficiente',
        `Tu balance disponible es ${formatMoney(userBalance)}. Al apartar ${formatMoney(
          addedToGoals
        )}, tu balance total quedará en ${formatMoney(userBalance - addedToGoals)}. ¿Deseas continuar?`
      );
      if (!proceed) return;
    }

    try {
      setSavingForm(true);
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          name: cleanName,
          targetAmount: targetNum,
          currentAmount: savedNum,
          category: goalCategory,
          targetDate: goalTargetDate.trim() || undefined,
        });
      } else {
        await addGoal({
          name: cleanName,
          targetAmount: targetNum,
          currentAmount: savedNum,
          category: goalCategory,
          targetDate: goalTargetDate.trim() || undefined,
        });
        await saveCustomProductPrice(cleanName, targetNum, goalCategory);
      }
      setFormModalVisible(false);
      await loadData();
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'No se pudo guardar la meta.');
    } finally {
      setSavingForm(false);
    }
  };

  const openDepositModal = (goal: SavingsGoal, mode: 'add' | 'withdraw' = 'add') => {
    setDepositGoal(goal);
    setDepositMode(mode);
    setDepositAmount('');
    setDepositModalVisible(true);
  };

  const handleApplyDeposit = async (overrideAmount?: number) => {
    if (!depositGoal) return;
    const rawAmount =
      overrideAmount !== undefined
        ? overrideAmount
        : parseFloat(depositAmount.replace(/,/g, ''));

    if (isNaN(rawAmount) || rawAmount <= 0) {
      Alert.alert('Monto inválido', 'Ingresa una cantidad mayor a 0.');
      return;
    }

    if (depositMode === 'withdraw' && rawAmount > depositGoal.currentAmount) {
      Alert.alert(
        'Monto excedido',
        `Solo tienes ${formatMoney(depositGoal.currentAmount)} ahorrados en esta meta.`
      );
      return;
    }

    if (depositMode === 'add' && rawAmount > userBalance) {
      const proceed = await confirmAction(
        'Balance insuficiente',
        `Tu balance disponible es ${formatMoney(userBalance)}. Si abonas ${formatMoney(
          rawAmount
        )}, tu balance total quedará en ${formatMoney(userBalance - rawAmount)}. ¿Deseas continuar?`
      );
      if (!proceed) return;
    }

    const delta = depositMode === 'add' ? rawAmount : -rawAmount;
    try {
      setSavingDeposit(true);
      await depositToGoal(depositGoal.id, delta);
      setDepositModalVisible(false);
      await loadData();
    } catch {
      Alert.alert('Error', 'No se pudo actualizar el ahorro de la meta.');
    } finally {
      setSavingDeposit(false);
    }
  };

  const handleDeleteGoal = (goal: SavingsGoal) => {
    const executeDelete = async () => {
      await deleteGoal(goal.id);
      await loadData();
    };

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' &&
        window.confirm(`¿Eliminar la meta "${goal.name}"?`);
      if (confirmed) {
        void executeDelete();
      }
      return;
    }

    Alert.alert('Eliminar meta', `¿Seguro que quieres eliminar "${goal.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void executeDelete() },
    ]);
  };

  const askAIAboutGoal = (goal: SavingsGoal) => {
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
    const prompt =
      remaining > 0
        ? `¿Puedo comprar ${goal.name} de ${goal.targetAmount} pesos con el dinero que tengo? Ya llevo ${goal.currentAmount} ahorrados.`
        : `Ya completé mi meta de ${goal.name} por ${goal.targetAmount} pesos, ¿me conviene comprarlo ahora?`;

    router.push({
      pathname: '/ai-assistant',
      params: { prompt },
    } as any);
  };

  const selectedMonths = useMemo(() => {
    for (const m of TIMEFRAME_MONTHS) {
      if (goalTargetDate === addMonthsToLabel(m)) return m;
    }
    return null;
  }, [goalTargetDate]);

  const parsedTarget = parseFloat(goalTarget.replace(/,/g, ''));
  const parsedInitial = goalInitialSaved.trim()
    ? parseFloat(goalInitialSaved.replace(/,/g, ''))
    : 0;
  const monthlyEstimate =
    selectedMonths && !isNaN(parsedTarget) && parsedTarget > 0
      ? Math.max(0, parsedTarget - (isNaN(parsedInitial) ? 0 : parsedInitial)) /
        selectedMonths
      : null;

  if (!currentUser) {
    return (
      <ResponsiveScreen backgroundColor={colors.background}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Metas y Ahorros</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.emptyAuthBox}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="lock-closed-outline" size={32} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Inicia sesión para ver tus metas</Text>
          <Text style={styles.emptySubtext}>
            Tus metas de ahorro y productos deseados se guardan de forma privada en tu cuenta.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.replace('/auth/login' as any)}
          >
            <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
          </TouchableOpacity>
        </View>
      </ResponsiveScreen>
    );
  }

  return (
    <ResponsiveScreen backgroundColor={colors.background}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Metas y Ahorros</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.aiShortcutBtn}
            onPress={() => router.push('/ai-assistant' as any)}
          >
            <Ionicons name="sparkles" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.addHeaderBtn} onPress={openCreateModal}>
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta Hero Resumen */}
          <View style={styles.heroCard}>
            <View style={styles.heroDecorOne} />
            <View style={styles.heroDecorTwo} />

            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.heroEyebrow}>Total apartado en metas</Text>
                <Text style={styles.heroAmount}>{formatMoney(summary.totalSaved)}</Text>
              </View>
              <View style={styles.heroBadge}>
                <Ionicons name="flag" size={14} color="#FFFFFF" />
                <Text style={styles.heroBadgeText}>
                  {goals.length} {goals.length === 1 ? 'meta' : 'metas'}
                </Text>
              </View>
            </View>

            <View style={styles.heroProgressTrack}>
              <View
                style={[
                  styles.heroProgressFill,
                  { width: `${summary.overallProgress}%` },
                ]}
              />
            </View>

            <View style={styles.heroFooterRow}>
              <Text style={styles.heroMetaText}>
                Objetivo global: {formatMoney(summary.totalTarget)} ({summary.overallProgress.toFixed(0)}%)
              </Text>
              <Text style={styles.heroMetaText}>
                Balance disponible: {formatMoney(userBalance)}
              </Text>
            </View>
          </View>

          {/* Filtros + Botón Nueva Meta */}
          <View style={styles.controlsRow}>
            <View style={styles.filterPills}>
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'active', label: 'Activas' },
                  { id: 'completed', label: 'Logradas' },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setFilter(tab.id)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.newGoalChip} onPress={openCreateModal}>
              <Ionicons name="search-outline" size={15} color={colors.primary} />
              <Text style={styles.newGoalChipText}>Buscar y crear</Text>
            </TouchableOpacity>
          </View>

          {/* Lista de metas */}
          {filteredGoals.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="rocket-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {goals.length === 0
                  ? 'Crea tu primera meta de ahorro'
                  : 'No hay metas en esta vista'}
              </Text>
              <Text style={styles.emptySubtext}>
                {goals.length === 0
                  ? 'Busca el precio de cualquier producto (iPhone, laptop, freidora, viaje, bici...) para generar tu meta automáticamente.'
                  : 'Cambia el filtro superior o agrega una nueva meta.'}
              </Text>
              <TouchableOpacity style={styles.primaryButton} onPress={openCreateModal}>
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>Buscar producto y crear meta</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredGoals.map((goal) => {
              const meta = GOAL_CATEGORY_META[goal.category] || GOAL_CATEGORY_META.Producto;
              const pct =
                goal.targetAmount > 0
                  ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100)
                  : 0;
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              const isCompleted = goal.currentAmount >= goal.targetAmount;
              const canCoverNow = userBalance >= remaining && remaining > 0;

              return (
                <View key={goal.id} style={styles.goalCard}>
                  <View style={styles.goalHeaderRow}>
                    <View style={[styles.goalIconBox, { backgroundColor: meta.bg }]}>
                      <Ionicons
                        name={meta.icon as keyof typeof Ionicons.glyphMap}
                        size={21}
                        color={meta.color}
                      />
                    </View>
                    <View style={styles.goalTitleBlock}>
                      <Text style={styles.goalName} numberOfLines={1}>
                        {goal.name}
                      </Text>
                      <View style={styles.goalTagsRow}>
                        <View style={[styles.categoryTag, { backgroundColor: meta.bg }]}>
                          <Text style={[styles.categoryTagText, { color: meta.color }]}>
                            {goal.category}
                          </Text>
                        </View>
                        {goal.targetDate ? (
                          <Text style={styles.targetDateText}>
                            Meta: {goal.targetDate}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    {isCompleted ? (
                      <View style={styles.completedBadge}>
                        <Ionicons name="checkmark-circle" size={14} color={colors.income} />
                        <Text style={styles.completedBadgeText}>Lograda</Text>
                      </View>
                    ) : (
                      <Text style={styles.pctLabel}>{pct.toFixed(0)}%</Text>
                    )}
                  </View>

                  {/* Barra de progreso */}
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: isCompleted ? colors.income : colors.primary,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.amountsRow}>
                    <Text style={styles.savedAmountText}>
                      {formatMoney(goal.currentAmount)}{' '}
                      <Text style={styles.targetAmountText}>
                        / {formatMoney(goal.targetAmount)}
                      </Text>
                    </Text>
                    <Text
                      style={[
                        styles.remainingText,
                        isCompleted && { color: colors.income },
                      ]}
                    >
                      {isCompleted ? '¡Listo para comprar!' : `Faltan ${formatMoney(remaining)}`}
                    </Text>
                  </View>

                  {canCoverNow && (
                    <View style={styles.readyHint}>
                      <Ionicons name="flash-outline" size={14} color={colors.income} />
                      <Text style={styles.readyHintText}>
                        Tu balance actual ({formatMoney(userBalance)}) cubre lo que falta.
                      </Text>
                    </View>
                  )}

                  {/* Acciones de la meta */}
                  <View style={styles.goalActionsRow}>
                    <TouchableOpacity
                      style={styles.depositBtn}
                      onPress={() => openDepositModal(goal, 'add')}
                    >
                      <Ionicons name="add-circle-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.depositBtnText}>Abonar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.aiAskBtn}
                      onPress={() => askAIAboutGoal(goal)}
                    >
                      <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
                      <Text style={styles.aiAskBtnText}>Plan IA</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => openEditModal(goal)}
                    >
                      <Ionicons name="create-outline" size={17} color={colors.textSecondary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => handleDeleteGoal(goal)}
                    >
                      <Ionicons name="trash-outline" size={17} color={colors.expense} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          {/* Banner Asistente Virtual */}
          <TouchableOpacity
            style={styles.assistantBanner}
            onPress={() =>
              router.push({
                pathname: '/ai-assistant',
                params: { prompt: 'Busca el precio de una freidora de aire' },
              } as any)
            }
          >
            <View style={styles.assistantBannerIcon}>
              <Ionicons name="sparkles" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.assistantBannerTitle}>
                ¿Quieres consultar precios o armar un plan con IA?
              </Text>
              <Text style={styles.assistantBannerSub}>
                Pregunta al asistente por cualquier producto para ver si te alcanza y crear la meta.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Modal Crear / Editar Meta */}
      <Modal
        visible={formModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFormModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingGoal ? 'Editar Meta' : 'Nueva Meta de Ahorro'}
              </Text>
              <TouchableOpacity onPress={() => setFormModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {!editingGoal && (
                <>
                  {/* Buscador de precios integrado */}
                  <View style={styles.priceSearchBox}>
                    <Text style={styles.priceSearchTitle}>
                      Buscar precio de producto
                    </Text>
                    <Text style={styles.priceSearchSub}>
                      Busca entre +100 productos o precios en línea para llenar tu meta al instante.
                    </Text>
                    <View style={styles.priceSearchRow}>
                      <TextInput
                        style={styles.priceSearchInput}
                        placeholder="Ej. Laptop gamer, PS5, Licuadora Ninja..."
                        placeholderTextColor={colors.textMuted}
                        value={priceQuery}
                        onChangeText={setPriceQuery}
                        onSubmitEditing={() => void handleSearchPrices()}
                        returnKeyType="search"
                      />
                      <TouchableOpacity
                        style={styles.priceSearchBtn}
                        onPress={() => void handleSearchPrices()}
                        disabled={searchingPrices}
                      >
                        {searchingPrices ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="search" size={16} color="#FFFFFF" />
                            <Text style={styles.priceSearchBtnText}>Buscar</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>

                    {priceResults.length > 0 ? (
                      <View style={styles.priceResultsList}>
                        {priceResults.map((item, idx) => (
                          <TouchableOpacity
                            key={`${item.displayName}-${idx}`}
                            style={styles.priceResultCard}
                            onPress={() => applyPriceResult(item)}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.priceResultName} numberOfLines={2}>
                                {item.displayName}
                              </Text>
                              <Text style={styles.priceResultMeta}>
                                {item.source === 'live'
                                  ? 'En vivo (Mercado Libre)'
                                  : item.source === 'custom'
                                    ? 'Precio guardado'
                                    : 'Catálogo MXN'}
                                {item.maxMxn > item.minMxn
                                  ? ` · Rango ${formatMoney(item.minMxn)} - ${formatMoney(item.maxMxn)}`
                                  : ''}
                              </Text>
                            </View>
                            <View style={styles.priceResultRight}>
                              <Text style={styles.priceResultAmount}>
                                {formatMoney(item.estimatedMxn)}
                              </Text>
                              <Text style={styles.priceUseLink}>Usar</Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : hasSearchedPrices && !searchingPrices ? (
                      <View style={styles.noPriceBox}>
                        <Text style={styles.noPriceText}>
                          No encontramos coincidencias exactas. Puedes consultar en tienda y escribir el monto abajo:
                        </Text>
                        <View style={styles.storeLinksRow}>
                          <TouchableOpacity
                            style={styles.storeLinkChip}
                            onPress={() =>
                              void openStorePriceSearch(priceQuery || goalName, 'google')
                            }
                          >
                            <Ionicons name="logo-google" size={13} color={colors.primary} />
                            <Text style={styles.storeLinkText}>Google Shopping</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.storeLinkChip}
                            onPress={() =>
                              void openStorePriceSearch(priceQuery || goalName, 'mercadolibre')
                            }
                          >
                            <Ionicons name="bag-outline" size={13} color={colors.primary} />
                            <Text style={styles.storeLinkText}>Mercado Libre</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.fieldLabel}>Ideas rápidas</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginBottom: 14 }}
                  >
                    {GOAL_TEMPLATES.map((tpl) => (
                      <TouchableOpacity
                        key={tpl.name}
                        style={styles.templateChip}
                        onPress={() => applyTemplate(tpl)}
                      >
                        <Text style={styles.templateChipText}>{tpl.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <Text style={styles.fieldLabel}>Producto u objetivo</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. iPhone 18 Pro Max, Laptop, Viaje..."
                placeholderTextColor={colors.textMuted}
                value={goalName}
                onChangeText={(text) => {
                  setGoalName(text);
                  if (!editingGoal) {
                    setGoalCategory(inferGoalCategory(text));
                  }
                }}
              />

              <Text style={styles.fieldLabel}>Precio o meta total (MXN)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. 34999"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                value={goalTarget}
                onChangeText={setGoalTarget}
              />

              <Text style={styles.fieldLabel}>Ahorro inicial / actual (MXN)</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                value={goalInitialSaved}
                onChangeText={setGoalInitialSaved}
              />

              <Text style={styles.fieldLabel}>Categoría</Text>
              <View style={styles.chipsWrap}>
                {GOAL_CATEGORIES.map((cat) => {
                  const selected = goalCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.choiceChip, selected && styles.choiceChipSelected]}
                      onPress={() => setGoalCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          selected && styles.choiceChipTextSelected,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Plazo estimado (opcional)</Text>
              <View style={styles.chipsWrap}>
                {TIMEFRAME_MONTHS.map((m) => {
                  const label = addMonthsToLabel(m);
                  const selected = goalTargetDate === label;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[styles.choiceChip, selected && styles.choiceChipSelected]}
                      onPress={() => setGoalTargetDate(selected ? '' : label)}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          selected && styles.choiceChipTextSelected,
                        ]}
                      >
                        {m} meses ({label})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {monthlyEstimate !== null ? (
                <View style={styles.monthlyPlanHint}>
                  <Ionicons name="calculator-outline" size={16} color={colors.primary} />
                  <Text style={styles.monthlyPlanText}>
                    Ahorrando ~{formatMoney(monthlyEstimate)}/mes alcanzarías tu meta en{' '}
                    {selectedMonths} meses.
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.saveModalBtn, savingForm && { opacity: 0.6 }]}
                onPress={handleSaveForm}
                disabled={savingForm}
              >
                <Text style={styles.saveModalBtnText}>
                  {savingForm
                    ? 'Guardando...'
                    : editingGoal
                      ? 'Guardar cambios'
                      : 'Crear meta'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Abonar / Retirar */}
      <Modal
        visible={depositModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDepositModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdropCenter}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.depositCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {depositGoal?.name || 'Actualizar ahorro'}
              </Text>
              <TouchableOpacity onPress={() => setDepositModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {depositGoal && (
              <>
                <Text style={styles.depositSubtext}>
                  Llevas {formatMoney(depositGoal.currentAmount)} de{' '}
                  {formatMoney(depositGoal.targetAmount)}
                </Text>

                <View style={styles.balancePreviewBox}>
                  <Text style={styles.balancePreviewText}>
                    Balance disponible: <Text style={{ fontWeight: '800' }}>{formatMoney(userBalance)}</Text>
                  </Text>
                  {(() => {
                    const typed = parseFloat(depositAmount.replace(/,/g, ''));
                    if (isNaN(typed) || typed <= 0) return null;
                    const projected =
                      depositMode === 'add' ? userBalance - typed : userBalance + typed;
                    return (
                      <Text
                        style={[
                          styles.balancePreviewText,
                          {
                            marginTop: 3,
                            color: projected < 0 ? colors.expense : colors.income,
                          },
                        ]}
                      >
                        Balance después: {formatMoney(projected)}
                      </Text>
                    );
                  })()}
                </View>

                <View style={styles.modeSwitchRow}>
                  <TouchableOpacity
                    style={[
                      styles.modeBtn,
                      depositMode === 'add' && styles.modeBtnActiveAdd,
                    ]}
                    onPress={() => setDepositMode('add')}
                  >
                    <Text
                      style={[
                        styles.modeBtnText,
                        depositMode === 'add' && styles.modeBtnTextActive,
                      ]}
                    >
                      + Abonar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modeBtn,
                      depositMode === 'withdraw' && styles.modeBtnActiveWithdraw,
                    ]}
                    onPress={() => setDepositMode('withdraw')}
                  >
                    <Text
                      style={[
                        styles.modeBtnText,
                        depositMode === 'withdraw' && styles.modeBtnTextActive,
                      ]}
                    >
                      - Retirar
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Montos rápidos</Text>
                <View style={styles.chipsWrap}>
                  {QUICK_DEPOSIT_AMOUNTS.map((amt) => (
                    <TouchableOpacity
                      key={amt}
                      style={styles.quickAmtChip}
                      onPress={() => void handleApplyDeposit(amt)}
                      disabled={savingDeposit}
                    >
                      <Text style={styles.quickAmtText}>
                        {depositMode === 'add' ? '+' : '-'}${amt}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {depositMode === 'add' &&
                    depositGoal.targetAmount > depositGoal.currentAmount && (
                      <TouchableOpacity
                        style={[styles.quickAmtChip, { backgroundColor: colors.incomeSoft }]}
                        onPress={() =>
                          void handleApplyDeposit(
                            depositGoal.targetAmount - depositGoal.currentAmount
                          )
                        }
                        disabled={savingDeposit}
                      >
                        <Text style={[styles.quickAmtText, { color: colors.income }]}>
                          Completar meta
                        </Text>
                      </TouchableOpacity>
                    )}
                </View>

                <Text style={styles.fieldLabel}>Monto personalizado (MXN)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej. 750"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={depositAmount}
                  onChangeText={setDepositAmount}
                />

                <TouchableOpacity
                  style={[styles.saveModalBtn, savingDeposit && { opacity: 0.6 }]}
                  onPress={() => void handleApplyDeposit()}
                  disabled={savingDeposit}
                >
                  <Text style={styles.saveModalBtnText}>
                    {savingDeposit
                      ? 'Actualizando...'
                      : depositMode === 'add'
                        ? 'Confirmar abono'
                        : 'Confirmar retiro'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    aiShortcutBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    addHeaderBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loaderContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    scrollContainer: {
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 32,
    },
    heroCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 20,
      marginBottom: 18,
      overflow: 'hidden',
      ...heroShadow,
    },
    heroDecorOne: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: 'rgba(255,255,255,0.08)',
      top: -50,
      right: -35,
    },
    heroDecorTwo: {
      position: 'absolute',
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: 'rgba(255,255,255,0.06)',
      bottom: -40,
      left: -25,
    },
    heroTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 14,
    },
    heroEyebrow: {
      fontSize: 12,
      fontWeight: '600',
      color: 'rgba(255,255,255,0.82)',
      marginBottom: 4,
    },
    heroAmount: {
      fontSize: 30,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: -0.5,
    },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.18)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    heroBadgeText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    heroProgressTrack: {
      height: 9,
      borderRadius: 5,
      backgroundColor: 'rgba(255,255,255,0.22)',
      overflow: 'hidden',
      marginBottom: 10,
    },
    heroProgressFill: {
      height: '100%',
      backgroundColor: '#6EE7B7',
      borderRadius: 5,
    },
    heroFooterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    heroMetaText: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.88)',
      fontWeight: '600',
    },
    controlsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
      gap: 8,
    },
    filterPills: {
      flexDirection: 'row',
      gap: 6,
      flexWrap: 'wrap',
    },
    filterPill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterPillTextActive: {
      color: '#FFFFFF',
    },
    newGoalChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 14,
    },
    newGoalChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    goalCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    goalHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    goalIconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    goalTitleBlock: {
      flex: 1,
      marginRight: 8,
    },
    goalName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 4,
    },
    goalTagsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    categoryTag: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    categoryTagText: {
      fontSize: 11,
      fontWeight: '700',
    },
    targetDateText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    pctLabel: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.primary,
    },
    completedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.incomeSoft,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 10,
    },
    completedBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.income,
    },
    progressTrack: {
      height: 9,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 5,
      overflow: 'hidden',
      marginBottom: 8,
    },
    progressFill: {
      height: '100%',
      borderRadius: 5,
    },
    amountsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 12,
    },
    savedAmountText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    targetAmountText: {
      fontWeight: '600',
      color: colors.textSecondary,
    },
    remainingText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    readyHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.incomeSoft,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
      marginBottom: 12,
    },
    readyHintText: {
      fontSize: 12,
      color: colors.income,
      fontWeight: '600',
      flex: 1,
    },
    goalActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    depositBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
    },
    depositBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    aiAskBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      marginRight: 'auto',
    },
    aiAskBtnText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    iconActionBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 28,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 16,
      ...cardShadow,
    },
    emptyAuthBox: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 32,
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 22,
      backgroundColor: colors.primarySoft,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 14,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
      marginBottom: 6,
    },
    emptySubtext: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: 18,
    },
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 14,
      ...heroShadow,
    },
    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    assistantBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.primarySoft,
      borderRadius: 18,
      padding: 14,
      marginTop: 6,
      borderWidth: 1,
      borderColor: colors.primaryLight,
    },
    assistantBannerIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    assistantBannerTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 2,
    },
    assistantBannerSub: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 17,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(17, 24, 39, 0.5)',
      justifyContent: 'flex-end',
    },
    modalBackdropCenter: {
      flex: 1,
      backgroundColor: 'rgba(17, 24, 39, 0.5)',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      padding: 20,
      maxHeight: '90%',
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    depositCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 20,
      maxWidth: 460,
      width: '100%',
      alignSelf: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      flex: 1,
      marginRight: 8,
    },
    priceSearchBox: {
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 12,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    priceSearchTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 2,
    },
    priceSearchSub: {
      fontSize: 11,
      color: colors.textSecondary,
      marginBottom: 10,
      lineHeight: 15,
    },
    priceSearchRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    priceSearchInput: {
      flex: 1,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 14,
      color: colors.text,
    },
    priceSearchBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primary,
      paddingHorizontal: 13,
      paddingVertical: 10,
      borderRadius: 12,
    },
    priceSearchBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    priceResultsList: {
      marginTop: 10,
      gap: 8,
    },
    priceResultCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    priceResultName: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    priceResultMeta: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    priceResultRight: {
      alignItems: 'flex-end',
    },
    priceResultAmount: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.primary,
    },
    priceUseLink: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.income,
      marginTop: 2,
    },
    noPriceBox: {
      marginTop: 10,
      gap: 8,
    },
    noPriceText: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    storeLinksRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    storeLinkChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
    },
    storeLinkText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 6,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
      marginBottom: 14,
    },
    templateChip: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 12,
      marginRight: 8,
    },
    templateChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 16,
    },
    choiceChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    choiceChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    choiceChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    choiceChipTextSelected: {
      color: '#FFFFFF',
    },
    monthlyPlanHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      marginBottom: 14,
    },
    monthlyPlanText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    saveModalBtn: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 4,
      ...heroShadow,
    },
    saveModalBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
    },
    depositSubtext: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 10,
    },
    balancePreviewBox: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 12,
    },
    balancePreviewText: {
      fontSize: 12,
      color: colors.text,
      fontWeight: '600',
    },
    modeSwitchRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    modeBtn: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 12,
      backgroundColor: colors.background,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    modeBtnActiveAdd: {
      backgroundColor: colors.income,
      borderColor: colors.income,
    },
    modeBtnActiveWithdraw: {
      backgroundColor: colors.expense,
      borderColor: colors.expense,
    },
    modeBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    modeBtnTextActive: {
      color: '#FFFFFF',
    },
    quickAmtChip: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
    },
    quickAmtText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },
  });
