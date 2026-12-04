import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BiometricLockOverlay } from '../components/BiometricLockOverlay';
import { BiometricProvider } from '../context/BiometricContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';

function RootNavigator() {
  const { isDark, colors } = useAppTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {/* Flujo inicial y Autenticación */}
        <Stack.Screen name="index" />
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/register" />

        {/* Flujo principal con pestañas */}
        <Stack.Screen name="tabs" />

        {/* Pantallas secundarias y modales */}
        <Stack.Screen name="add-expense" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-income" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ai-assistant" />
        <Stack.Screen name="ai-analysis" />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="goals" />
      </Stack>
      <BiometricLockOverlay />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <BiometricProvider>
          <RootNavigator />
        </BiometricProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
