import { Image } from 'expo-image';
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';

export type BrandLogoVariant = 'brand' | 'assistant' | 'analysis';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: number;
  style?: StyleProp<ViewStyle>;
  showGlow?: boolean;
}

const LOGO_SOURCES: Record<BrandLogoVariant, number> = {
  brand: require('../../assets/images/controlfin-logo.png'),
  assistant: require('../../assets/images/assistant-logo.png'),
  analysis: require('../../assets/images/analysis-logo.png'),
};

export function BrandLogo({
  variant = 'brand',
  size = 44,
  style,
  showGlow = false,
}: BrandLogoProps) {
  const { colors } = useAppTheme();
  const radius = Math.round(size * 0.3);

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: showGlow ? colors.primaryLight : 'rgba(255,255,255,0.2)',
        },
        showGlow && styles.glowShadow,
        style,
      ]}
    >
      <Image
        source={LOGO_SOURCES[variant]}
        style={{ width: size, height: size, borderRadius: radius }}
        contentFit="cover"
        transition={150}
      />
    </View>
  );
}

interface BrandHeaderTitleProps {
  subtitle?: string;
}

export function BrandHeaderLockup({ subtitle }: BrandHeaderTitleProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.lockupRow}>
      <BrandLogo variant="brand" size={40} showGlow />
      <View style={styles.lockupTextWrap}>
        <View style={styles.wordmarkRow}>
          <Text style={[styles.wordmarkPrimary, { color: colors.text }]}>Control</Text>
          <Text style={[styles.wordmarkAccent, { color: colors.primary }]}>Fin</Text>
          <View style={[styles.proBadge, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.proBadgeText, { color: colors.primary }]}>IA</Text>
          </View>
        </View>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  glowShadow: {
    shadowColor: '#6344F5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 7,
  },
  lockupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  lockupTextWrap: {
    flexShrink: 1,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmarkPrimary: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  wordmarkAccent: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  proBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
});
