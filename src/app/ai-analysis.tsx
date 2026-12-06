import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow, heroShadow } from '../constants/design';
import { useAppTheme } from '../context/ThemeContext';

export default function AIAnalysisScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ResponsiveScreen backgroundColor={colors.background}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Análisis Inteligente</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Banner Hero de Diagnóstico */}
        <View style={styles.scoreCard}>
          <View style={styles.cardDecor} />
          <View style={styles.scoreHeader}>
            <View style={styles.sparkleBadge}>
              <Ionicons name="sparkles" size={18} color="#FFFFFF" />
            </View>
            <Text style={styles.scoreTitle}>Salud Financiera IA</Text>
          </View>
          <View style={styles.scoreValueRow}>
            <Text style={styles.scoreValue}>85</Text>
            <Text style={styles.scoreMax}>/ 100</Text>
            <View style={styles.scoreStatusPill}>
              <Text style={styles.scoreStatusText}>Saludable</Text>
            </View>
          </View>
          <Text style={styles.scoreSubtitle}>
            Tus hábitos de consumo están equilibrados. Tienes buen control sobre tus gastos fijos.
          </Text>
        </View>

        {/* Insights Relevantes */}
        <Text style={styles.sectionTitle}>Hallazgos Clave</Text>

        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.warning} />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Gasto elevado en Entretenimiento</Text>
            <Text style={styles.insightDescription}>
              Has superado tu presupuesto en este rubro por $180.00. Te recomendamos reducir compras impulsivas el fin de semana.
            </Text>
          </View>
        </View>

        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: colors.incomeSoft }]}>
            <Ionicons name="trending-up-outline" size={22} color={colors.income} />
          </View>
          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Ahorro constante</Text>
            <Text style={styles.insightDescription}>
              Has logrado mantener un margen de ahorro promedio del 35% de tus ingresos este mes.
            </Text>
          </View>
        </View>

        <View style={styles.insightCard}>
          <View style={[styles.iconCircle, { backgroundColor: colors.infoSoft }]}>
            <Ionicons name="calendar-outline" size={22} color={colors.info} />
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
          <View style={styles.recHeader}>
            <Ionicons name="bulb-outline" size={18} color={colors.primary} />
            <Text style={styles.recHeaderText}>Oportunidad de ahorro</Text>
          </View>
          <Text style={styles.recommendationText}>
            &ldquo;Si rediriges el 10% de tus gastos en comida fuera de casa a un fondo de ahorro automático, podrías acumular $1,200.00 adicionales en los próximos 3 meses.&rdquo;
          </Text>
        </View>
      </ScrollView>
    </ResponsiveScreen>
  );
}

const createStyles = (colors: AppThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    scrollContainer: {
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 28,
    },
    scoreCard: {
      backgroundColor: colors.primary,
      borderRadius: 24,
      padding: 22,
      marginBottom: 22,
      overflow: 'hidden',
      ...heroShadow,
    },
    cardDecor: {
      position: 'absolute',
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      top: -50,
      right: -40,
    },
    scoreHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    sparkleBadge: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: 'rgba(255, 255, 255, 0.18)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    scoreTitle: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
      marginLeft: 10,
    },
    scoreValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginBottom: 10,
      gap: 6,
    },
    scoreValue: {
      color: '#FFFFFF',
      fontSize: 40,
      fontWeight: '800',
    },
    scoreMax: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: 18,
      fontWeight: '700',
    },
    scoreStatusPill: {
      marginLeft: 'auto',
      backgroundColor: 'rgba(16, 185, 129, 0.25)',
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 12,
    },
    scoreStatusText: {
      color: '#A7F3D0',
      fontSize: 12,
      fontWeight: '700',
    },
    scoreSubtitle: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      lineHeight: 19,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 12,
    },
    insightCard: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      ...cardShadow,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    insightContent: {
      flex: 1,
    },
    insightTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 4,
    },
    insightDescription: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    recommendationCard: {
      backgroundColor: colors.primarySoft,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.primaryLight,
    },
    recHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    },
    recHeaderText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },
    recommendationText: {
      fontSize: 13,
      color: colors.text,
      lineHeight: 20,
    },
  });
