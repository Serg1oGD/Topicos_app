import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

interface BudgetCategory {
  id: string;
  name: string;
  spent: number;
  limit: number;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

const BUDGETS: BudgetCategory[] = [
  {
    id: '1',
    name: 'Alimentación',
    spent: 1820,
    limit: 2000,
    icon: 'restaurant-outline',
    color: '#FF3B30',
  },
  {
    id: '2',
    name: 'Transporte',
    spent: 1040,
    limit: 1200,
    icon: 'car-outline',
    color: '#5856D6',
  },
  {
    id: '3',
    name: 'Entretenimiento',
    spent: 780,
    limit: 600, // Superado
    icon: 'film-outline',
    color: '#FF9500',
  },
  {
    id: '4',
    name: 'Escuela',
    spent: 520,
    limit: 1000,
    icon: 'school-outline',
    color: '#34C759',
  },
];

export default function BudgetScreen() {
  const totalSpent = BUDGETS.reduce((acc, curr) => acc + curr.spent, 0);
  const totalLimit = BUDGETS.reduce((acc, curr) => acc + curr.limit, 0);
  const totalPercentage = Math.min(Math.round((totalSpent / totalLimit) * 100), 100);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Presupuesto mensual</Text>
        <TouchableOpacity style={styles.editButton}>
          <Ionicons name="create-outline" size={20} color="#5E42E2" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Resumen Global del Presupuesto */}
        <View style={styles.globalCard}>
          <Text style={styles.globalTitle}>Presupuesto Total (Septiembre)</Text>
          <Text style={styles.globalAmount}>
            ${totalSpent.toLocaleString()} <Text style={styles.globalLimit}>/${totalLimit.toLocaleString()}</Text>
          </Text>

          {/* Barra Global */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${totalPercentage}%` }]} />
          </View>
          <Text style={styles.percentageText}>{totalPercentage}% consumido</Text>
        </View>

        {/* Desglose por Categoría */}
        <Text style={styles.sectionTitle}>Presupuestos por Categoría</Text>

        {BUDGETS.map((item) => {
          const percent = Math.round((item.spent / item.limit) * 100);
          const isOverBudget = item.spent > item.limit;

          return (
            <View key={item.id} style={styles.budgetItemCard}>
              <View style={styles.itemHeader}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconBox, { backgroundColor: item.color + '15' }]}>
                    <Ionicons name={item.icon} size={20} color={item.color} />
                  </View>
                  <Text style={styles.itemName}>{item.name}</Text>
                </View>

                <Text style={styles.itemValues}>
                  ${item.spent} <Text style={styles.itemLimit}>/${item.limit}</Text>
                </Text>
              </View>

              {/* Barra de progreso de la categoría */}
              <View style={styles.categoryBarBg}>
                <View
                  style={[
                    styles.categoryBarFill,
                    {
                      width: `${Math.min(percent, 100)}%`,
                      backgroundColor: isOverBudget ? '#FF3B30' : item.color,
                    },
                  ]}
                />
              </View>

              {/* Alerta de presupuesto excedido */}
              {isOverBudget && (
                <View style={styles.warningRow}>
                  <Ionicons name="warning-outline" size={14} color="#FF3B30" />
                  <Text style={styles.warningText}>
                    Has excedido el presupuesto por ${(item.spent - item.limit).toFixed(2)}
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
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
  editButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  globalCard: {
    backgroundColor: '#5E42E2', // Púrpura principal
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  globalTitle: {
    color: '#E0D9FA',
    fontSize: 13,
    marginBottom: 6,
  },
  globalAmount: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  globalLimit: {
    fontSize: 16,
    color: '#E0D9FA',
    fontWeight: 'normal',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
  },
  percentageText: {
    color: '#E0D9FA',
    fontSize: 12,
    textAlign: 'right',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 14,
  },
  budgetItemCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  itemValues: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  itemLimit: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: 'normal',
  },
  categoryBarBg: {
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    overflow: 'hidden',
  },
  categoryBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  warningText: {
    fontSize: 11,
    color: '#FF3B30',
    marginLeft: 4,
    fontWeight: '500',
  },
});