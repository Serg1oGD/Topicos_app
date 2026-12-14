import { router } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../components/BrandLogo';
import { useAppTheme } from '../context/ThemeContext';
import { auth } from '../services/firebaseConfig';

export default function SplashScreen() {
  const { colors } = useAppTheme();

  useEffect(() => {
    let navigated = false;
    const minDelay = new Promise<void>((resolve) => setTimeout(resolve, 1400));

    const authCheck = new Promise<boolean>((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe();
        resolve(Boolean(user));
      });
    });

    void Promise.all([minDelay, authCheck]).then(([, isAuthenticated]) => {
      if (navigated) return;
      navigated = true;
      router.replace((isAuthenticated ? '/tabs/home' : '/auth/login') as any);
    });

    return () => {
      navigated = true;
    };
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: '#191147' }]}>
      <View style={[styles.decorCircleLarge, { backgroundColor: colors.primary }]} />
      <View style={styles.decorCircleSmall} />

      <View style={styles.logoRing}>
        <BrandLogo variant="brand" size={96} showGlow />
      </View>

      <View style={styles.wordmarkRow}>
        <Text style={styles.logo}>Control</Text>
        <Text style={[styles.logo, { color: '#34F5B5' }]}>Fin</Text>
      </View>
      <Text style={styles.tagline}>Finanzas, análisis inteligente e inversiones</Text>

      <View style={styles.pillRow}>
        <View style={styles.featurePill}>
          <Text style={styles.featurePillText}>Gastos</Text>
        </View>
        <View style={styles.featurePill}>
          <Text style={styles.featurePillText}>Asistente IA</Text>
        </View>
        <View style={styles.featurePill}>
          <Text style={styles.featurePillText}>Inversiones</Text>
        </View>
      </View>

      <View style={styles.loaderWrapper}>
        <ActivityIndicator size="large" color="#34F5B5" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    overflow: 'hidden',
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    opacity: 0.28,
    top: -110,
    right: -110,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(16, 217, 148, 0.14)',
    bottom: -80,
    left: -90,
  },
  logoRing: {
    padding: 8,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    marginBottom: 20,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 6,
    fontWeight: '500',
    textAlign: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  featurePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  featurePillText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  loaderWrapper: {
    marginTop: 36,
  },
});
