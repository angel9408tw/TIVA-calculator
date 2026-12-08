import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { beginNewCase } from '../../state/actions';
import { useStore } from '../../state/store';
import { Btn, Card, H, M, Notice, Screen, T, useTheme } from '../../ui/kit';

const FUTURE = ['Vasopressors', 'Emergency Drugs', 'Neuromuscular Blocking Agents', 'Local Anesthetic Calculator', 'Regional Anesthesia', 'Pediatric Anesthesia', 'Fluid & Blood Transfusion'];

export default function Home() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const err = useStore(s => s.error);
  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <H size={26}>Anesthesia Assistant</H>
        <M>Clinical Anesthesia Toolkit</M>
      </View>
      {err ? <Notice tone="danger">本機資料庫錯誤：{err}</Notice> : null}
      <View style={{ gap: 10 }}>
        <Btn big kind="primary" label="New Case" sub="建立麻醉案件" onPress={() => beginNewCase()} />
        <Btn big label="Resume Active Case" sub={cur ? (cur.status === 'active' ? '進行中' : '草稿') : '目前沒有案件'} disabled={!cur}
          onPress={() => (cur?.status === 'active' ? router.navigate('/case') : router.push('/case/mode'))} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {[
          ['Quick Calculator', '/quick'], ['Favorites', '/favorites'], ['Drug Library', '/library'], ['Case History', '/history'],
          ['Emergence Planner', '/case/emergence'], ['Dilution', '/dilution'], ['Bolus', '/bolus'], ['PK/PD Simulator', '/pkpd'],
        ].map(([label, href]) => (
          <Btn key={label} label={label} style={{ flexBasis: '47%', flexGrow: 1 }}
            disabled={href === '/case/emergence' && !cur}
            onPress={() => router.push(href as never)} />
        ))}
      </View>
      <Card>
        <H size={17}>未來模組</H>
        <M>以下功能尚未開發，目前無法使用。</M>
        {FUTURE.map(f => (
          <View key={f} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
            <T style={{ color: c.mute }}>{f}</T>
            <T style={{ color: c.warn, fontSize: 13, fontWeight: '700' }}>尚未開發</T>
          </View>
        ))}
      </Card>
      <M>本 App 為臨床輔助工具，所有參考資料皆為 Pending Clinical Review，不是已驗證的臨床決策工具，也不控制任何醫療設備。</M>
    </Screen>
  );
}
