import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { COMPARISONS, LIBRARY, REF_VERSION } from '../../data/library';
import { Btn, Card, Field, H, M, Row, Screen } from '../../ui/kit';

export default function Library() {
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const list = LIBRARY.filter(m => !k || [m.name, m.sub, ...m.rows.flat()].some(s => s.toLowerCase().includes(k)));
  return (
    <Screen>
      <Field label="搜尋藥物或內容" value={q} onChangeText={setQ} keyboard="default" placeholder="例如 CYP3A4、Flumazenil" />
      <View style={{ gap: 8 }}>
        {list.map(m => <Btn key={m.id} label={m.name} sub={m.sub} onPress={() => router.push({ pathname: '/library/[id]', params: { id: m.id } })} />)}
        {list.length === 0 ? <M>找不到符合的藥物。</M> : null}
      </View>
      {COMPARISONS.map(cmp => (
        <Card key={cmp.title}>
          <H size={17}>{cmp.title}</H>
          {cmp.rows.map(r => <Row key={r[0]} label={r[0]} value={`${r[1]}｜${r[2]}`} />)}
          <M>{cmp.head.slice(1).join('｜')}</M>
        </Card>
      ))}
      <M>資料版本 {REF_VERSION}，全部為 Pending Clinical Review。離線可用。</M>
    </Screen>
  );
}
