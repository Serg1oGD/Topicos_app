import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function StatsScreen() {
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month');

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Estadísticas</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Selector de Periodo */}
        <View style={styles.periodSelector}>
          <TouchableOpacity
            style={[styles.periodTab, period === 'month' && styles.activePeriodTab]}
            onPress={() => setPeriod('month')}
          >
            <Text style={[styles.periodText, period === 'month' && styles.activePeriodText]}>
              Este mes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodTab, period === 'quarter' && styles.activePeriodTab]}
            onPress={() => setPeriod('quarter')}
          >
            <Text style={[styles.periodText, period === 'quarter' && styles.activePeriodText]}>
              Trimestre
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodTab, period === 'year' && styles.activePeriodTab]}
            onPress={() => setPeriod('year')}
          >
            <Text style={[styles.periodText, period === 'year' && styles.activePeriodText]}>
              Año
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta Resumen Comparativo */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Gasto Total</Text>
          <Text style={styles.summaryAmount}>$5,200.00</Text>
          <View style={styles.badgeContainer}>
            <Ionicons name="arrow-down-outline" size={14} color="#34C759" />
            <Text style={styles.badgeText}>12% menos que el mes pasado</Text>
          </View>
        </View>

        {/* Barras Comparativas de Gastos por Categoría */}
        <Text style={styles.sectionTitle}>Top Categorías de Gasto</Text>

        <View style={styles.chartCard}>
          {/* Categoría 1 */}
          <View style={styles.barGroup}>
            <View style={styles.barLabelRow}>
              <Text style={styles.categoryName}>Alimentación</Text>
              <Text style={styles.categoryAmount}>$1,820.00 (35%)</Text>
            </View>
            <View style={styles.barBackground}>
              <View style={[styles.barFill, { width: '35%', backgroundColor: '#FF3B30' }]} />
            </View>
          </View>

          {/* Categoría 2 */}
          <View style={styles.barGroup}>
            <View style={styles.barLabelRow}>
              <Text style={styles.categoryName}>Transporte</Text>
              <Text style={styles.categoryAmount}>$1,040.00 (20%)</Text>
            </View>
            <View style={styles.barBackground}>
              <View style={[styles.barFill, { width: '20%', backgroundColor: '#5856D6' }]} />
            </View>
          </View>

          {/* Categoría 3 */}
          <View style={styles.barGroup}>
            <View style={styles.barLabelRow}>
              <Text style={styles.categoryName}>Entretenimiento</Text>
              <Text style={styles.categoryAmount}>$780.00 (15%)</Text>
            </View>
            <View style={styles.barBackground}>
              <View style={[styles.barFill, { width: '15%', backgroundColor: '#FF9500' }]} />
            </View>
          </View>

          {/* Categoría 4 */}
          <View style={styles.barGroup}>
            <View style={styles.barLabelRow}>
              <Text style={styles.categoryName}>Escuela</Text>
              <Text style={styles.categoryAmount}>$520.00 (10%)</Text>
            </View>
            <View style={styles.barBackground}>
              <View style={[styles.barFill, { width: '10%', backgroundColor: '#34C759' }]} />
            </View>
          </View>
        </View>

        {/* Métricas Adicionales */}
        <Text style={styles.sectionTitle}>Métricas de Ahorro</Text>
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Promedio diario</Text>
            <Text style={styles.metricValue}>$173.33</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Ahorro estimado</Text>
            <Text style={[styles.metricValue, { color: '#34C759' }]}>$2,800.00</Text>
          </View>
        </View>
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
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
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
  periodSelector: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 3,
    marginBottom: 20,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  activePeriodTab: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  periodText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8E93',
  },
  activePeriodText: {
    color: '#1C1C1E',
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  summaryTitle: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5F9ED',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34C759',
    marginLeft: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  barGroup: {
    marginBottom: 16,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  categoryName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  categoryAmount: {
    fontSize: 12,
    color: '#8E8E93',
  },
  barBackground: {
    height: 10,
    backgroundColor: '#F2F2F7',
    borderRadius: 5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 5,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  metricLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
});