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

export default function AddExpenseScreen() {
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Alimentación');
  const [paymentMethod, setPaymentMethod] = useState('Efectivo');
  const [date, setDate] = useState('30/09/2026');
  const [note, setNote] = useState('');

  const handleSave = () => {
    // Aquí se guardará el gasto en el estado global o base de datos
    router.back();
  };

  return (
    <ResponsiveScreen backgroundColor="#FFFFFF" keyboardAvoiding>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Agregar gasto</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Concepto */}
        <Text style={styles.label}>Concepto</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Ej. Comida, Uber, Netflix..."
            placeholderTextColor="#B0B0B7"
            value={concept}
            onChangeText={setConcept}
          />
        </View>

        {/* Cantidad */}
        <Text style={styles.label}>Cantidad</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.currencyPrefix}>$</Text>
          <TextInput
            style={[styles.input, styles.amountInput]}
            placeholder="0.00"
            placeholderTextColor="#B0B0B7"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>

        {/* Categoría */}
        <Text style={styles.label}>Categoría</Text>
        <View style={styles.selectorContainer}>
          <View style={styles.selectorLeft}>
            <Ionicons name="restaurant-outline" size={18} color="#FF3B30" style={styles.selectorIcon} />
            <Text style={styles.selectorText}>{category}</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#8E8E93" />
        </View>

        {/* Método de pago */}
        <Text style={styles.label}>Método de pago</Text>
        <View style={styles.selectorContainer}>
          <View style={styles.selectorLeft}>
            <Ionicons name="wallet-outline" size={18} color="#5E42E2" style={styles.selectorIcon} />
            <Text style={styles.selectorText}>{paymentMethod}</Text>
          </View>
          <Ionicons name="chevron-down" size={18} color="#8E8E93" />
        </View>

        {/* Fecha */}
        <Text style={styles.label}>Fecha</Text>
        <View style={styles.selectorContainer}>
          <View style={styles.selectorLeft}>
            <Ionicons name="calendar-outline" size={18} color="#8E8E93" style={styles.selectorIcon} />
            <Text style={styles.selectorText}>{date}</Text>
          </View>
        </View>

        {/* Nota (Opcional) */}
        <Text style={styles.label}>Nota (opcional)</Text>
        <View style={[styles.inputContainer, styles.textAreaContainer]}>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Ej. Almuerzo con amigos"
            placeholderTextColor="#B0B0B7"
            multiline
            numberOfLines={3}
            value={note}
            onChangeText={setNote}
          />
        </View>

        {/* Botón Guardar */}
        <TouchableOpacity style={styles.primaryButton} onPress={handleSave}>
          <Text style={styles.primaryButtonText}>Guardar gasto</Text>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  backButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1C1C1E',
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginRight: 6,
  },
  amountInput: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  selectorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    paddingHorizontal: 16,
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
    color: '#1C1C1E',
  },
  textAreaContainer: {
    height: 90,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  textArea: {
    height: '100%',
    textAlignVertical: 'top',
  },
  primaryButton: {
    backgroundColor: '#5E42E2', // Púrpura principal
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});