import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { init, useStore } from '../state/store';
import { useTheme } from '../ui/kit';

export default function RootLayout() {
  const loaded = useStore(s => s.loaded);
  const theme = useStore(s => s.settings.theme);
  const c = useTheme();
  useEffect(() => { init(); }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
      {!loaded ? (
        <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={c.accent} /></View>
      ) : (
        <Stack screenOptions={{ headerStyle: { backgroundColor: c.card }, headerTintColor: c.ink, contentStyle: { backgroundColor: c.bg }, headerBackTitle: '返回' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="case/mode" options={{ title: '麻醉方式' }} />
          <Stack.Screen name="case/profile" options={{ title: 'Patient Profile' }} />
          <Stack.Screen name="case/drugs" options={{ title: 'Drug Selection' }} />
          <Stack.Screen name="case/recommend" options={{ title: 'Drug Recommendation' }} />
          <Stack.Screen name="case/setup" options={{ title: 'Dilution & Calculator' }} />
          <Stack.Screen name="case/emergence" options={{ title: 'Emergence Plan' }} />
          <Stack.Screen name="case/recovery" options={{ title: 'Recovery' }} />
          <Stack.Screen name="case/summary" options={{ title: 'Case Summary' }} />
          <Stack.Screen name="quick" options={{ title: 'Quick Calculator' }} />
          <Stack.Screen name="dilution" options={{ title: 'Drug Dilution' }} />
          <Stack.Screen name="bolus" options={{ title: 'Bolus Calculator' }} />
          <Stack.Screen name="favorites" options={{ title: 'Favorites' }} />
          <Stack.Screen name="history" options={{ title: 'Case History' }} />
          <Stack.Screen name="library/[id]" options={{ title: 'Drug Library' }} />
          <Stack.Screen name="pkpd" options={{ title: 'TCI PK/PD' }} />
        </Stack>
      )}
    </SafeAreaProvider>
  );
}
