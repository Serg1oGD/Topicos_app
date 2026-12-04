import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
    <View style={[styles.container, { backgroundColor: colors.primary }]}>
      <View style={styles.decorCircleLarge} />
      <View style={styles.decorCircleSmall} />

      <View style={styles.logoBadge}>
        <Ionicons name="wallet" size={44} color={colors.primary} />
      </View>

      <Text style={styles.logo}>ControlFin</Text>
      <Text style={styles.tagline}>Tus finanzas personales bajo control</Text>

      <View style={styles.loaderWrapper}>
        <ActivityIndicator size="large" color="#FFFFFF" />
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
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    top: -90,
    right: -100,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    bottom: -60,
    left: -80,
  },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  logo: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.82)',
    marginTop: 6,
    fontWeight: '500',
  },
  loaderWrapper: {
    marginTop: 40,
  },
});
