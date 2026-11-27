import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import type { ColorValue } from 'react-native';

function renderTabIcon(name: React.ComponentProps<typeof Ionicons>['name']) {
  return ({ color, size }: { color: ColorValue | null; size: number }) => (
    <Ionicons
      name={name}
      size={size}
      color={typeof color === 'number' || color === null ? undefined : color}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#5E42E2', // Color morado principal
        tabBarInactiveTintColor: '#8E8E93',
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Inicio',
          tabBarIcon: renderTabIcon('home-outline'),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Movimientos',
          tabBarIcon: renderTabIcon('list-outline'),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Estadísticas',
          tabBarIcon: renderTabIcon('bar-chart-outline'),
        }}
      />
      <Tabs.Screen
        name="budget"
        options={{
          title: 'Presupuesto',
          tabBarIcon: renderTabIcon('pie-chart-outline'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: renderTabIcon('person-outline'),
        }}
      />
    </Tabs>
  );
}