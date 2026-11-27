import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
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
import { auth } from '../../services/firebaseConfig';
import { addTransaction } from '../../services/firestoreService';

const CATEGORIES_EXPENSE = ['Comida', 'Transporte', 'Entretenimiento', 'Servicios', 'Salud', 'Otros'];
const CATEGORIES_INCOME = ['Salario', 'Freelance', 'Inversiones', 'Regalos', 'Otros'];

export default function AddTransactionScreen() {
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
      router.back(); // Regresar al Dashboard
    } catch (error) {
      console.error('Error al guardar transacción:', error);
      Alert.alert('Error', 'No se pudo guardar la transacción en la base de datos.');
    } finally {
      setLoading(false);
    }
  };

  const currentCategories = type === 'expense' ? CATEGORIES_EXPENSE : CATEGORIES_INCOME;

  return (
    <ResponsiveScreen
      backgroundColor="#FFFFFF"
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
            <Ionicons name="close" size={24} color="#1C1C1E" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nuevo Movimiento</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Selector de Tipo (Gasto / Ingreso) */}
        <View style={styles.typeSelector}>
          <TouchableOpacity
            style={[styles.typeButton, type === 'expense' && styles.activeExpenseButton]}
            onPress={() => handleTypeChange('expense')}
          >
            <Text style={[styles.typeButtonText, type === 'expense' && styles.activeButtonText]}>
              Gasto
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.typeButton, type === 'income' && styles.activeIncomeButton]}
            onPress={() => handleTypeChange('income')}
          >
            <Text style={[styles.typeButtonText, type === 'income' && styles.activeButtonText]}>
              Ingreso
            </Text>
          </TouchableOpacity>
        </View>

        {/* Input de Monto */}
        <View style={styles.amountContainer}>
          <Text style={styles.currencySymbol}>$</Text>
          <TextInput
            style={styles.amountInput}
            placeholder="0.00"
            placeholderTextColor="#C7C7CC"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>

        {/* Formulario */}
        <View style={styles.formContainer}>
          <Text style={styles.label}>Descripción / Título</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. Comida en restaurante, Nómina..."
            placeholderTextColor="#8E8E93"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Categoría</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
            {currentCategories.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  category === cat && styles.activeCategoryChip,
                ]}
                onPress={() => setCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    category === cat && styles.activeCategoryChipText,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Botón de Guardar */}
        <TouchableOpacity
          style={[styles.saveButton, loading && styles.disabledButton]}
          onPress={handleSave}
          disabled={loading}
        >
          <Text style={styles.saveButtonText}>
            {loading ? 'Guardando...' : 'Registrar Movimiento'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContainer: {
    padding: 20,
    paddingTop: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  typeSelector: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
  },
  activeExpenseButton: {
    backgroundColor: '#FF3B30',
  },
  activeIncomeButton: {
    backgroundColor: '#34C759',
  },
  typeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#8E8E93',
  },
  activeButtonText: {
    color: '#FFFFFF',
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
  currencySymbol: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginRight: 4,
  },
  amountInput: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1C1C1E',
    minWidth: 100,
    textAlign: 'center',
  },
  formContainer: {
    marginBottom: 30,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3A3A3C',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1C1C1E',
    marginBottom: 20,
  },
  categoriesScroll: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  activeCategoryChip: {
    backgroundColor: '#5E42E2',
    borderColor: '#5E42E2',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#3A3A3C',
    fontWeight: '500',
  },
  activeCategoryChipText: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: '#5E42E2',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
});