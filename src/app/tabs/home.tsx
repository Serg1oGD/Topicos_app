import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function HomeScreen() {
  const [showBalance, setShowBalance] = useState(true);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* 1. Header con Saludo, Avatar y Notificaciones */}
        <View style={styles.headerContainer}>
          <View style={styles.userInfo}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150' }}
              style={styles.avatar}
            />
            <Text style={styles.greeting}>¡Hola, Nadia!</Text>
          </View>
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={() => router.push('/alerts')}
          >
            <Ionicons name="notifications-outline" size={22} color="#1C1C1E" />
          </TouchableOpacity>
        </View>

        {/* 2. Tarjeta Principal de Saldo Morada */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.balanceTitle}>Saldo disponible</Text>
            <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
              <Ionicons
                name={showBalance ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>

          <Text style={styles.balanceAmount}>
            {showBalance ? '$2,800.00' : '••••••••'}
          </Text>

          {/* Subcard de Ingresos y Gastos */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Ingresos</Text>
              <Text style={styles.incomeText}>$8,000.00</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Gastos</Text>
              <Text style={styles.expenseText}>$5,200.00</Text>
            </View>
          </View>
        </View>

        {/* 3. Sección Gastos por Categoría */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Gastos por categoría</Text>
          <TouchableOpacity style={styles.dropdownButton}>
            <Text style={styles.dropdownText}>Este mes</Text>
            <Ionicons name="chevron-down-outline" size={14} color="#8E8E93" />
          </TouchableOpacity>
        </View>

        <View style={styles.categoryCard}>
          {/* Simulación Gráfica de Donut / Leyendas */}
          <View style={styles.chartContainer}>
            <View style={styles.donutChart}>
              <Text style={styles.donutTotal}>$5,200</Text>
              <Text style={styles.donutSubtext}>Total</Text>
            </View>

            {/* Lista de Porcentajes */}
            <View style={styles.legendContainer}>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#FF3B30' }]} />
                <Text style={styles.legendName}>Alimentación</Text>
                <Text style={styles.legendPercent}>35%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#5856D6' }]} />
                <Text style={styles.legendName}>Transporte</Text>
                <Text style={styles.legendPercent}>20%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#FF9500' }]} />
                <Text style={styles.legendName}>Entretenimiento</Text>
                <Text style={styles.legendPercent}>15%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#34C759' }]} />
                <Text style={styles.legendName}>Escuela</Text>
                <Text style={styles.legendPercent}>10%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#007AFF' }]} />
                <Text style={styles.legendName}>Servicios</Text>
                <Text style={styles.legendPercent}>10%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: '#AF52DE' }]} />
                <Text style={styles.legendName}>Otros</Text>
                <Text style={styles.legendPercent}>5%</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 4. Botones de Acción Rápida */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/add-expense')}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: '#FFE5E5' }]}>
              <Ionicons name="add" size={24} color="#FF3B30" />
            </View>
            <Text style={styles.actionText}>Agregar{"\n"}gasto</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/add-income')}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: '#E5F9ED' }]}>
              <Ionicons name="add" size={24} color="#34C759" />
            </View>
            <Text style={styles.actionText}>Agregar{"\n"}ingreso</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/ai-assistant')}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: '#EFEBFD' }]}>
              <Ionicons name="sparkles" size={22} color="#5E42E2" />
            </View>
            <Text style={styles.actionText}>Asistente{"\n"}IA</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 12,
  },
  greeting: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  balanceCard: {
    backgroundColor: '#5E42E2', // Púrpura principal
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceTitle: {
    color: '#E0D9FA',
    fontSize: 13,
    fontWeight: '500',
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: 'bold',
    marginVertical: 12,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  statBox: {
    flex: 1,
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginHorizontal: 12,
  },
  statLabel: {
    color: '#E0D9FA',
    fontSize: 11,
    marginBottom: 2,
  },
  incomeText: {
    color: '#34C759',
    fontSize: 15,
    fontWeight: 'bold',
  },
  expenseText: {
    color: '#FF6B6B',
    fontSize: 15,
    fontWeight: 'bold',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  dropdownText: {
    fontSize: 12,
    color: '#8E8E93',
    marginRight: 4,
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  donutChart: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 8,
    borderColor: '#5E42E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  donutTotal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  donutSubtext: {
    fontSize: 10,
    color: '#8E8E93',
  },
  legendContainer: {
    flex: 1,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  legendName: {
    flex: 1,
    fontSize: 12,
    color: '#1C1C1E',
  },
  legendPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  actionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1C1C1E',
    textAlign: 'center',
  },
});