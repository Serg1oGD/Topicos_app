import { Stack } from 'expo-router';
import React from 'react';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Flujo inicial y Autenticación */}
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)/login" />
      <Stack.Screen name="(auth)/register" />

      {/* Flujo principal con pestañas */}
      <Stack.Screen name="(tabs)" />

      {/* Pantallas secundarias y modales */}
      <Stack.Screen name="add-expense" options={{ presentation: 'modal', headerShown: true, title: 'Agregar gasto' }} />
      <Stack.Screen name="add-income" options={{ presentation: 'modal', headerShown: true, title: 'Agregar ingreso' }} />
      <Stack.Screen name="ai-assistant" options={{ headerShown: true, title: 'Asistente IA' }} />
      <Stack.Screen name="ai-analysis" options={{ headerShown: true, title: 'Análisis con IA' }} />
      <Stack.Screen name="alerts" options={{ headerShown: true, title: 'Alertas' }} />
      <Stack.Screen name="settings" options={{ headerShown: true, title: 'Configuración' }} />
    </Stack>
  );
}