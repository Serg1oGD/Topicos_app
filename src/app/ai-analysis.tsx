import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BrandLogo } from '../components/BrandLogo';
import { ResponsiveScreen } from '../components/responsive-screen';
import { AppThemeColors, cardShadow, heroShadow } from '../constants/design';
import { useAppTheme } from '../context/ThemeContext';
import {
  FinancialAnalysis,
  loadFinancialAnalysis,
} from '../services/aiAnalysisService';

export default function AIAnalysisScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [analysis, setAnalysis] = useState<FinancialAnalysis | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      const data = await loadFinancialAnalysis();
      setAnalysis(data);
    } catch (error) {
      console.error('Error cargando diagnóstico financiero:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchAnalysis();
    }, [fetchAnalysis])
  );

  return (
    <ResponsiveScreen backgroundColor={colors.background}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <BrandLogo variant="analysis" size={28} />
          <Text style={styles.headerTitle}>Diagnóstico IA</Text>
        </View>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push('/tabs/stats' as any)}
        >
          <Ionicons name="bar-chart-outline" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading || !analysis ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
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
              <Text style={styles.scoreValue}>{analysis.score}</Text>
              <Text style={styles.scoreMax}>/ 100</Text>
              <View style={styles.scoreStatusPill}>
                <Text style={styles.scoreStatusText}>{analysis.status}</Text>
              </View>
            </View>
            <Text style={styles.scoreSubtitle}>{analysis.summary}</Text>
          </View>

          {/* Insights Relevantes */}
          <Text style={styles.sectionTitle}>Hallazgos Clave</Text>

          {analysis.insights.map((item) => {
            const color =
              item.tone === 'danger'
                ? colors.expense
                : item.tone === 'warning'
                  ? colors.warning
                  : item.tone === 'positive'
                    ? colors.income
                    : colors.info;
            const bg =
              item.tone === 'danger'
                ? colors.expenseSoft
                : item.tone === 'warning'
                  ? colors.warningSoft
                  : item.tone === 'positive'
                    ? colors.incomeSoft
                    : colors.infoSoft;
            const icon: keyof typeof Ionicons.glyphMap =
              item.tone === 'danger'
                ? 'alert-circle-outline'
                : item.tone === 'warning'
                  ? 'warning-outline'
                  : item.tone === 'positive'
                    ? 'trending-up-outline'
                    : 'calendar-outline';

            return (
              <View key={item.id} style={styles.insightCard}>
                <View style={[styles.iconCircle, { backgroundColor: bg }]}>
                  <Ionicons name={icon} size={22} color={color} />
                </View>
                <View style={styles.insightContent}>
                  <Text style={styles.insightTitle}>{item.title}</Text>
                  <Text style={styles.insightDescription}>{item.description}</Text>
                </View>
              </View>
            );
          })}

          {/* Recomendación de IA */}
          {analysis.recommendation && (
            <>
              <Text style={styles.sectionTitle}>Recomendación del Asistente</Text>
              <View style={styles.recommendationCard}>
                <View style={styles.recHeader}>
                  <Ionicons name="bulb-outline" size={18} color={colors.primary} />
                  <Text style={styles.recHeaderText}>Acción sugerida</Text>
                </View>
                <Text style={styles.recommendationText}>{analysis.recommendation}</Text>
              </View>
            </>
          )}

          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/tabs/stats' as any)}
          >
            <Ionicons name="analytics-outline" size={18} color="#FFFFFF" />
            <Text style={styles.ctaButtonText}>Abrir Análisis Detallado de Gastos</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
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
    headerCenter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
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
    loaderWrap: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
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
      marginBottom: 18,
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
    ctaButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 14,
      ...heroShadow,
    },
    ctaButtonText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
  });
