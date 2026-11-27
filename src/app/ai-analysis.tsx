import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';

export default function AIAnalysisScreen() {
  return (
    <ResponsiveScreen backgroundColor="#FFFFFF">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1C1C1E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Análisis Inteligente</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Banner de Diagnóstico */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreHeader}>
            <Ionicons name="sparkles" size={24} color="#FFFFFF" />
            <Text style={styles.scoreTitle}>Salud Financiera IA</Text>
          </View>
          <Text style={styles.scoreValue}>85 / 100</Text>
          <Text style={styles.scoreSubtitle}>
            Tus hábitos de consumo están equilibrados. Tienes buen control sobre tus gastos fijos.
          </Text>
        </View>

        {/* Insights Relevantes */}
        <Text style={styles.sectionTitle}>Hallazgos Clave</Text>

        {/* Insight 1 */}
        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: '#FF950015' }]}>
            <Ionicons name="alert-circle-outline" size={22} color="#FF9500" />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Gasto elevado en Entretenimiento</Text>
            <Text style={styles.insightDescription}>
              Has superado tu presupuesto en este rubro por $180.00. Te recomendamos reducir compras impulsivas el fin de semana.
            </Text>
          </View>
        </View>

        {/* Insight 2 */}
        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: '#34C75915' }]}>
            <Ionicons name="trending-up-outline" size={22} color="#34C759" />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Ahorro constante</Text>
            <Text style={styles.insightDescription}>
              Has logrado mantener un margen de ahorro promedio del 35% de tus ingresos este mes.
            </Text>
          </View>
        </View>

        {/* Insight 3 */}
        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: '#5856D615' }]}>
            <Ionicons name="calendar-outline" size={22} color="#5856D6" />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Proyección de cierre</Text>
            <Text style={styles.insightDescription}>
              Se estima que terminarás el mes con un saldo positivo libre de $2,800.00.
            </Text>
          </View>
        </View>

        {/* Recomendación de IA */}
        <Text style={styles.sectionTitle}>Recomendación del Asistente</Text>
        <View style={styles.recommendationCard}>
          <Text style={styles.recommendationText}>
            "Si rediriges el 10% de tus gastos en comida fuera de casa a un fondo de ahorro automático, podrías acumular $1,200.00 adicionales en los próximos 3 meses."
          </Text>
        </View>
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
  scoreCard: {
    backgroundColor: '#5E42E2',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  scoreTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  scoreValue: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  scoreSubtitle: {
    color: '#E0D9FA',
    fontSize: 13,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  insightCard: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2F2F7',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  insightContent: {
    flex: 1,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  insightDescription: {
    fontSize: 12,
    color: '#8E8E93',
    lineHeight: 16,
  },
  recommendationCard: {
    backgroundColor: '#F2F0FF',
    borderRadius: 14,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#5E42E2',
  },
  recommendationText: {
    fontSize: 13,
    color: '#1C1C1E',
    fontStyle: 'italic',
    lineHeight: 18,
  },
});