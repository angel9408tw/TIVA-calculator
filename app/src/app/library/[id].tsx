import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { LIBRARY, REF_ITEMS } from '../../data/library';
import { Card, EvidenceTag, H, M, Notice, Screen, T, useTheme } from '../../ui/kit';

export default function Monograph() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = LIBRARY.find(x => x.id === id);
  if (!m) return <Screen><Notice tone="warn">找不到此藥物。</Notice></Screen>;
  const refs = REF_ITEMS.filter(r => r.drug === id);
  return (
    <Screen>
      <Stack.Screen options={{ title: m.name }} />
      <View><H size={24}>{m.name}</H><M>{m.sub}</M></View>
      <Notice tone="warn">Pending Clinical Review：內容整理自來源對話，尚未與原始仿單或文獻逐字核對。</Notice>
      <Card>
        {m.rows.map(([k, v]) => (
          <View key={k} style={{ gap: 2, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <M style={{ fontWeight: '700' }}>{k}</M>
            <T>{v}</T>
          </View>
        ))}
      </Card>
      {refs.length ? (
        <Card>
          <H size={17}>情境參考資料（{refs.length}）</H>
          {refs.map(r => (
            <View key={r.id} style={{ gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line }}>
              <M>{r.context === 'ga' ? '控制通氣全身麻醉' : r.context === 'sedation' ? '保留自主呼吸鎮靜' : '通用'}{r.combos ? `｜組合 ${r.combos.join('、')}` : ''}</M>
              <T>{r.text}</T>
              <EvidenceTag evidence={r.evidence} status={r.status} />
              <M>{r.source}</M>
            </View>
          ))}
        </Card>
      ) : null}
      <M>文獻來源：{m.sources.join('；')}</M>
    </Screen>
  );
}
