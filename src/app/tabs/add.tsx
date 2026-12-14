import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import { addTransaction } from '../../services/firestoreService';

const CATEGORIES_EXPENSE = [
  'Comida',
  'Transporte',
  'Entretenimiento',
  'Servicios',
  'Salud',
  'Inversiones',
  'Apuestas',
  'Otros',
];
const CATEGORIES_INCOME = ['Salario', 'Freelance', 'Inversiones', 'Apuestas', 'Regalos', 'Otros'];

export default function AddTransactionScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(CATEGORIES_EXPENSE[0]);
  const [loading, setLoading] = useState(false);

  const handleTypeChange = (newType: 'expense' | 'income') => {
    setType(newType);
    setCategory(newType === 'expense' ? CATEGORIES_EXPENSE[0] : CATEGORIES_INCOME[0]);
  };

  const handleSave = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      Alert.alert('Error', 'Debes iniciar sesión para registrar un movimiento.');
      return;
    }

    if (!title.trim() || !amount.trim()) {
      Alert.alert('Campos incompletos', 'Por favor ingresa un título y un monto.');
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Monto inválido', 'Por favor ingresa una cantidad numérica mayor a 0.');
      return;
    }

    try {
      setLoading(true);
      await addTransaction({
        userId: currentUser.uid,
        title: title.trim(),
        amount: numericAmount,
        type,
        category,
        date: new Date().toISOString(),
      });

      Alert.alert('¡Éxito!', 'Movimiento registrado correctamente.');
      router.back();
    } catch (error) {
      console.error('Error al guardar transacción:', error);
      Alert.alert('Error', 'No se pudo guardar la transacción en la base de datos.');
    } finally {
      setLoading(false);
    }
  };

  const currentCategories = type === 'expense' ? CATEGORIES_EXPENSE : CATEGORIES_INCOME;
  const isExpense = type === 'expense';

  return (
    <ResponsiveScreen
      backgroundColor={colors.background}
      edges={['top', 'left', 'right']}
      keyboardAvoiding
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Cabecera */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nuevo Movimiento</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* Selector de Tipo (Gasto / Ingreso) */}
        <View style={styles.typeSelector}>
          <TouchableOpacity
            style={[styles.typeButton, isExpense && styles.activeExpenseButton]}
            onPress={() => handleTypeChange('expense')}
          >
            <Ionicons
              name="arrow-up-circle-outline"
              size={18}
              color={isExpense ? '#FFFFFF' : colors.textSecondary}
            />
            <Text style={[styles.typeButtonText, isExpense && styles.activeButtonText]}>
              Gasto
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.typeButton, !isExpense && styles.activeIncomeButton]}
            onPress={() => handleTypeChange('income')}
          >
            <Ionicons
              name="arrow-down-circle-outline"
              size={18}
              color={!isExpense ? '#FFFFFF' : colors.textSecondary}
            />
            <Text style={[styles.typeButtonText, !isExpense && styles.activeButtonText]}>
              Ingreso
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta Hero de Monto */}
        <View
          style={[
            styles.amountCard,
            {
              backgroundColor: isExpense ? colors.expenseSoft : colors.incomeSoft,
              borderColor: isExpense ? colors.expense : colors.income,
            },
          ]}
        >
          <Text style={[styles.amountHelper, { color: isExpense ? colors.expense : colors.income }]}>
            {isExpense ? 'Monto del gasto' : 'Monto del ingreso'}
          </Text>
          <View style={styles.amountContainer}>
            <Text
              style={[
                styles.currencySymbol,
                { color: isExpense ? colors.expense : colors.income },
              ]}
            >
              $
            </Text>
            <TextInput
              style={[
                styles.amountInput,
                { color: isExpense ? colors.expense : colors.income },
              ]}
              placeholder="0.00"
              placeholderTextColor={isExpense ? colors.expense : colors.income}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
        </View>

        {/* Tarjeta de Detalles */}
        <View style={styles.formCard}>
          <Text style={styles.label}>Descripción / Título</Text>
          <View style={styles.inputWrapper}>
            <Ionicons
              name="create-outline"
              size={18}
              color={colors.textSecondary}
              style={{ marginRight: 10 }}
            />
            <TextInput
              style={styles.input}
              placeholder="Ej. Comida en restaurante, Nómina..."
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <Text style={styles.label}>Categoría</Text>
          <View style={styles.categoriesGrid}>
            {currentCategories.map((cat) => {
              const active = category === cat;
              const meta = getCategoryMeta(cat, type);
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryChip,
                    active && styles.activeCategoryChip,
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Ionicons
                    name={meta.icon}
                    size={16}
                    color={active ? '#FFFFFF' : meta.color}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      active && styles.activeCategoryChipText,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Botón de Guardar */}
        <TouchableOpacity
          style={[styles.saveButton, loading && styles.disabledButton]}
          onPress={handleSave}
          disabled={loading}
          activeOpacity={0.85}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.saveButtonText}>
            {loading ? 'Guardando...' : 'Registrar Movimiento'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    scrollContainer: {
      padding: 20,
      paddingTop: 14,
      paddingBottom: 28,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },
    typeSelector: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      padding: 4,
      marginBottom: 18,
    },
    typeButton: {
      flex: 1,
      flexDirection: 'row',
      gap: 6,
      paddingVertical: 11,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
    },
    activeExpenseButton: {
      backgroundColor: colors.expense,
    },
    activeIncomeButton: {
      backgroundColor: colors.income,
    },
    typeButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    activeButtonText: {
      color: '#FFFFFF',
    },
    amountCard: {
      borderRadius: 22,
      paddingVertical: 22,
      paddingHorizontal: 20,
      alignItems: 'center',
      marginBottom: 18,
      borderWidth: 1,
    },
    amountHelper: {
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 6,
    },
    amountContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    currencySymbol: {
      fontSize: 38,
      fontWeight: '800',
      marginRight: 4,
    },
    amountInput: {
      fontSize: 40,
      fontWeight: '800',
      minWidth: 120,
      textAlign: 'center',
    },
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 18,
      marginBottom: 22,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      height: 50,
      marginBottom: 18,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: colors.text,
    },
    categoriesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 9,
      backgroundColor: colors.background,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeCategoryChip: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    categoryChipText: {
      fontSize: 13,
      color: colors.text,
      fontWeight: '600',
    },
    activeCategoryChipText: {
      color: '#FFFFFF',
    },
    saveButton: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 16,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      ...heroShadow,
    },
    disabledButton: {
      opacity: 0.6,
    },
    saveButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: '#FFFFFF',
    },
  });
