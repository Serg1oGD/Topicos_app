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
import { ResponsiveScreen } from '../../components/responsive-screen';
import {
  AppThemeColors,
  cardShadow,
  getCategoryMeta,
  heroShadow,
} from '../../constants/design';
import { useAppTheme } from '../../context/ThemeContext';
import { auth } from '../../services/firebaseConfig';
import {
  BUDGET_CATEGORIES,
  getUserBudgets,
  getUserTransactions,
  setCategoryBudget,
} from '../../services/firestoreService';

const CATEGORIES = BUDGET_CATEGORIES;

export default function BudgetScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [budgets, setBudgets] = useState<{ [category: string]: number }>({});
  const [spent, setSpent] = useState<{ [category: string]: number }>({});
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(CATEGORIES[0]);
  const [limitInput, setLimitInput] = useState('');

  const loadData = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const bData = await getUserBudgets(currentUser.uid);
      const budgetMap: { [cat: string]: number } = {};
      bData.forEach((b) => (budgetMap[b.category] = b.limit));
      setBudgets(budgetMap);

      const transactions = await getUserTransactions(currentUser.uid, 200);
      const spentMap: { [cat: string]: number } = {};
      transactions
        .filter((t) => t.type === 'expense')
        .forEach((t) => {
          spentMap[t.category] = (spentMap[t.category] || 0) + t.amount;
        });
      setSpent(spentMap);
    } catch (error) {
      console.error('Error al cargar presupuestos:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const openModal = (category: string) => {
    setSelectedCategory(category);
    const existing = budgets[category];
    setLimitInput(existing && existing > 0 ? String(existing) : '');
    setModalVisible(true);
  };

  const handleSaveBudget = async () => {
    const currentUser = auth.currentUser;
    const limit = parseFloat(limitInput);

    if (!currentUser || isNaN(limit) || limit <= 0) {
      Alert.alert('Monto inválido', 'Por favor ingresa un límite válido mayor a 0.');
      return;
    }

    try {
      await setCategoryBudget(currentUser.uid, selectedCategory, limit);
      setModalVisible(false);
      setLimitInput('');
      loadData();
    } catch {
      Alert.alert('Error', 'No se pudo guardar el presupuesto.');
    }
  };

  const totalBudgeted = CATEGORIES.reduce((acc, cat) => acc + (budgets[cat] || 0), 0);
  const totalSpentBudgeted = CATEGORIES.reduce(
    (acc, cat) => (budgets[cat] > 0 ? acc + (spent[cat] || 0) : acc),
    0
  );
  const overallPct =
    totalBudgeted > 0 ? Math.min((totalSpentBudgeted / totalBudgeted) * 100, 100) : 0;

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Presupuestos</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.aiButton}
            onPress={() => router.push('/ai-assistant' as any)}
          >
            <Ionicons name="sparkles" size={15} color={colors.primary} />
            <Text style={styles.aiButtonText}>Asistente IA</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addButton} onPress={() => openModal(CATEGORIES[0])}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Definir</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
          {totalBudgeted > 0 && (
            <View style={styles.overviewCard}>
              <View style={styles.overviewHeader}>
                <Text style={styles.overviewLabel}>Resumen del Presupuesto</Text>
                <Text style={styles.overviewPct}>{overallPct.toFixed(0)}% usado</Text>
              </View>
              <Text style={styles.overviewValues}>
                ${totalSpentBudgeted.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                <Text style={styles.overviewTarget}>
                  / ${totalBudgeted.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Text>
              </Text>
              <View style={styles.overviewBarBg}>
                <View style={[styles.overviewBarFill, { width: `${overallPct}%` }]} />
              </View>
            </View>
          )}

          {CATEGORIES.map((cat) => {
            const limit = budgets[cat] || 0;
            const currentSpent = spent[cat] || 0;
            const rawPct = limit > 0 ? (currentSpent / limit) * 100 : 0;
            const percentage = Math.min(rawPct, 100);
            const isExceeded = limit > 0 && currentSpent > limit;
            const isNear = limit > 0 && !isExceeded && rawPct >= 80;
            const meta = getCategoryMeta(cat, 'expense');

            const statusColor = isExceeded
              ? colors.expense
              : isNear
                ? colors.warning
                : colors.primary;
            const statusBg = isExceeded
              ? colors.expenseSoft
              : isNear
                ? colors.warningSoft
                : colors.primarySoft;

            return (
              <TouchableOpacity
                key={cat}
                style={styles.card}
                activeOpacity={0.82}
                onPress={() => openModal(cat)}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleRow}>
                    <View style={[styles.catIconBox, { backgroundColor: meta.bg }]}>
                      <Ionicons name={meta.icon} size={18} color={meta.color} />
                    </View>
                    <View>
                      <Text style={styles.categoryTitle}>{cat}</Text>
                      <Text style={styles.limitsText}>
                        ${currentSpent.toFixed(2)} /{' '}
                        {limit > 0 ? `$${limit.toFixed(2)}` : 'Sin límite'}
                      </Text>
                    </View>
                  </View>

                  {limit > 0 ? (
                    <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                        {isExceeded ? 'Excedido' : isNear ? 'Cerca' : `${rawPct.toFixed(0)}%`}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.defineHint}>Definir</Text>
                  )}
                </View>

                {limit > 0 && (
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${percentage}%`,
                          backgroundColor: statusColor,
                        },
                      ]}
                    />
                  </View>
                )}

                {isExceeded && (
                  <Text style={styles.exceededWarning}>
                    ⚠️ Has superado este presupuesto por ${(currentSpent - limit).toFixed(2)}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Modal para establecer presupuesto */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Establecer Presupuesto</Text>

            <Text style={styles.label}>Categoría</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.chip, selectedCategory === cat && styles.activeChip]}
                  onPress={() => {
                    setSelectedCategory(cat);
                    const existing = budgets[cat];
                    setLimitInput(existing && existing > 0 ? String(existing) : '');
                  }}
                >
                  <Text style={[styles.chipText, selectedCategory === cat && styles.activeChipText]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Límite Mensual ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. 2000"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              value={limitInput}
              onChangeText={setLimitInput}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.surfaceAlt }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.primary }]}
                onPress={handleSaveBudget}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    aiButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primarySoft,
      paddingVertical: 8,
      paddingHorizontal: 11,
      borderRadius: 14,
      gap: 5,
    },
    aiButtonText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 14,
      gap: 4,
    },
    addButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
    overviewCard: {
      backgroundColor: colors.primary,
      borderRadius: 22,
      padding: 20,
      marginBottom: 16,
      ...heroShadow,
    },
    overviewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    overviewLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
    overviewPct: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    overviewValues: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginBottom: 12 },
    overviewTarget: { color: 'rgba(255,255,255,0.72)', fontSize: 14, fontWeight: '600' },
    overviewBarBg: {
      height: 8,
      backgroundColor: 'rgba(255,255,255,0.22)',
      borderRadius: 4,
      overflow: 'hidden',
    },
    overviewBarFill: {
      height: '100%',
      backgroundColor: '#FFFFFF',
      borderRadius: 4,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    catIconBox: {
      width: 40,
      height: 40,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },
    categoryTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    limitsText: { fontSize: 12, color: colors.textSecondary, fontWeight: '500', marginTop: 2 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    statusBadgeText: { fontSize: 12, fontWeight: '700' },
    defineHint: { fontSize: 12, fontWeight: '700', color: colors.primary },
    progressBackground: {
      height: 8,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 4,
      overflow: 'hidden',
    },
    progressBar: { height: '100%', borderRadius: 4 },
    exceededWarning: {
      color: colors.expense,
      fontSize: 12,
      marginTop: 8,
      fontWeight: '600',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(17, 24, 39, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 22,
      width: '100%',
      maxWidth: 460,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalTitle: { fontSize: 19, fontWeight: '800', marginBottom: 16, color: colors.text },
    label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 8 },
    chip: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
      marginRight: 8,
    },
    activeChip: { backgroundColor: colors.primary },
    chipText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
    activeChipText: { color: '#FFFFFF', fontWeight: '700' },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 14,
      fontSize: 16,
      color: colors.text,
      marginBottom: 20,
      backgroundColor: colors.background,
    },
    modalButtons: { flexDirection: 'row', gap: 12 },
    modalButton: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  });
