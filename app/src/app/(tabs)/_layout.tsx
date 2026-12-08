import { Tabs } from 'expo-router';
import React from 'react';
import { ColorValue, Text } from 'react-native';
import { useStore } from '../../state/store';
import { useTheme } from '../../ui/kit';

const Glyph = ({ g, color }: { g: string; color: ColorValue }) => <Text style={{ color, fontSize: 18, fontWeight: '800' }}>{g}</Text>;

export default function TabsLayout() {
  const c = useTheme();
  const active = useStore(s => s.current?.status === 'active');
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: c.card }, headerTintColor: c.ink, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
      tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.mute, sceneStyle: { backgroundColor: c.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'Anesthesia Assistant', tabBarIcon: ({ color }) => <Glyph g="⌂" color={color} /> }} />
      <Tabs.Screen name="calculator" options={{ title: 'Calculator', tabBarIcon: ({ color }) => <Glyph g="∑" color={color} /> }} />
      <Tabs.Screen name="case" options={{ title: 'Case', tabBarBadge: active ? '●' : undefined, tabBarIcon: ({ color }) => <Glyph g="◷" color={color} /> }} />
      <Tabs.Screen name="library" options={{ title: 'Drug Library', tabBarIcon: ({ color }) => <Glyph g="≡" color={color} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color }) => <Glyph g="⚙" color={color} /> }} />
    </Tabs>
  );
}
