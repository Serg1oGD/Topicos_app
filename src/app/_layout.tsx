import { Stack } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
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
      </Stack>
    </SafeAreaProvider>
  );
}