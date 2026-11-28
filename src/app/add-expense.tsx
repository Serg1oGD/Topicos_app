import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppColors, cardShadow, heroShadow } from '../constants/design';

export default function AddExpenseScreen() {
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [category] = useState('Alimentación');
  const [paymentMethod] = useState('Efectivo');
  const [date] = useState('30/09/2026');
  const [note, setNote] = useState('');

  const handleSave = () => {
    router.back();
  };

  return (
    <ResponsiveScreen backgroundColor={AppColors.background} keyboardAvoiding>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={AppColors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Agregar gasto</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.amountHero}>
          <Text style={styles.amountHeroLabel}>Monto del gasto</Text>
          <View style={styles.amountRow}>
            <Text style={styles.currencyPrefix}>$</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor="#FCA5A5"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.label}>Concepto</Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Ej. Comida, Uber, Netflix..."
              placeholderTextColor={AppColors.textMuted}
              value={concept}
              onChangeText={setConcept}
            />
          </View>

          <Text style={styles.label}>Categoría</Text>
          <View style={styles.selectorContainer}>
            <View style={styles.selectorLeft}>
              <Ionicons name="restaurant-outline" size={18} color={AppColors.expense} style={styles.selectorIcon} />
              <Text style={styles.selectorText}>{category}</Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={AppColors.textSecondary} />
          </View>

          <Text style={styles.label}>Método de pago</Text>
          <View style={styles.selectorContainer}>
            <View style={styles.selectorLeft}>
              <Ionicons name="wallet-outline" size={18} color={AppColors.primary} style={styles.selectorIcon} />
              <Text style={styles.selectorText}>{paymentMethod}</Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={AppColors.textSecondary} />
          </View>

          <Text style={styles.label}>Fecha</Text>
          <View style={styles.selectorContainer}>
            <View style={styles.selectorLeft}>
              <Ionicons name="calendar-outline" size={18} color={AppColors.textSecondary} style={styles.selectorIcon} />
              <Text style={styles.selectorText}>{date}</Text>
            </View>
          </View>

          <Text style={styles.label}>Nota (opcional)</Text>
          <View style={[styles.inputContainer, styles.textAreaContainer]}>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ej. Almuerzo con amigos"
              placeholderTextColor={AppColors.textMuted}
              multiline
              numberOfLines={3}
              value={note}
              onChangeText={setNote}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.primaryButton} onPress={handleSave} activeOpacity={0.85}>
          <Text style={styles.primaryButtonText}>Guardar gasto</Text>
        </TouchableOpacity>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: AppColors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: AppColors.text,
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  amountHero: {
    backgroundColor: AppColors.expenseSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 22,
    paddingVertical: 20,
    alignItems: 'center',
    marginBottom: 18,
  },
  amountHeroLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.expense,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencyPrefix: {
    fontSize: 34,
    fontWeight: '800',
    color: AppColors.expense,
    marginRight: 4,
  },
  amountInput: {
    fontSize: 36,
    fontWeight: '800',
    color: AppColors.expense,
    minWidth: 110,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: AppColors.surface,
    borderRadius: 22,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: AppColors.border,
    ...cardShadow,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: AppColors.text,
  },
  selectorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: AppColors.background,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 16,
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectorIcon: {
    marginRight: 10,
  },
  selectorText: {
    fontSize: 15,
    color: AppColors.text,
    fontWeight: '500',
  },
  textAreaContainer: {
    height: 90,
    alignItems: 'flex-start',
    paddingVertical: 10,
    marginBottom: 0,
  },
  textArea: {
    height: '100%',
    textAlignVertical: 'top',
  },
  primaryButton: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    ...heroShadow,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
