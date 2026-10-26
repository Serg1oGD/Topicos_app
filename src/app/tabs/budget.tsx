import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth } from '../../services/firebaseConfig';
import {
  Budget,
  getUserBudgets,
  getUserTransactions,
  setCategoryBudget,
} from '../../services/firestoreService';

const CATEGORIES = ['Comida', 'Transporte', 'Entretenimiento', 'Servicios', 'Salud', 'Otros'];

export default function BudgetScreen() {
  const [budgets, setBudgets] = useState<{ [category: string]: number }>({});
  const [spent, setSpent] = useState<{ [category: string]: number }>({});
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [limitInput, setLimitInput] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    try {
      setLoading(true);

      // 1. Cargar presupuestos
      const bData = await getUserBudgets(currentUser.uid);
      const budgetMap: { [cat: string]: number } = {};
      bData.forEach((b) => (budgetMap[b.category] = b.limit));
      setBudgets(budgetMap);

      // 2. Cargar gastos reales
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
    } catch (error) {
      Alert.alert('Error', 'No se pudo guardar el presupuesto.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Presupuestos</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Definir</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#5E42E2" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {CATEGORIES.map((cat) => {
            const limit = budgets[cat] || 0;
            const currentSpent = spent[cat] || 0;
            const percentage = limit > 0 ? Math.min((currentSpent / limit) * 100, 100) : 0;
            const isExceeded = limit > 0 && currentSpent > limit;

            return (
              <View key={cat} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.categoryTitle}>{cat}</Text>
                  <Text style={styles.limitsText}>
                    ${currentSpent.toFixed(2)} / {limit > 0 ? `$${limit.toFixed(2)}` : 'Sin límite'}
                  </Text>
                </View>

                {limit > 0 && (
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${percentage}%`,
                          backgroundColor: isExceeded ? '#FF3B30' : '#5E42E2',
                        },
                      ]}
                    />
                  </View>
                )}

                {isExceeded && (
                  <Text style={styles.exceededWarning}>⚠️ Has superado este presupuesto</Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Modal para establecer presupuesto */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Establecer Presupuesto</Text>

            <Text style={styles.label}>Categoría</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.chip, selectedCategory === cat && styles.activeChip]}
                  onPress={() => setSelectedCategory(cat)}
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
              keyboardType="numeric"
              value={limitInput}
              onChangeText={setLimitInput}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#EFEFF4' }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ color: '#8E8E93', fontWeight: 'bold' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: '#5E42E2' }]}
                onPress={handleSaveBudget}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA', paddingHorizontal: 20, paddingTop: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#1C1C1E' },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#5E42E2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 4,
  },
  addButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EFEFF4',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  categoryTitle: { fontSize: 15, fontWeight: 'bold', color: '#1C1C1E' },
  limitsText: { fontSize: 13, color: '#8E8E93', fontWeight: '500' },
  progressBackground: { height: 8, backgroundColor: '#EFEFF4', borderRadius: 4, overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: 4 },
  exceededWarning: { color: '#FF3B30', fontSize: 12, marginTop: 6, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 16, color: '#1C1C1E' },
  label: { fontSize: 13, fontWeight: '600', color: '#8E8E93', marginBottom: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#EFEFF4', marginRight: 8 },
  activeChip: { backgroundColor: '#5E42E2' },
  chipText: { fontSize: 13, color: '#8E8E93' },
  activeChipText: { color: '#FFFFFF', fontWeight: 'bold' },
  input: {
    borderWidth: 1,
    borderColor: '#EFEFF4',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
    backgroundColor: '#F8F9FA',
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  modalButton: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
});