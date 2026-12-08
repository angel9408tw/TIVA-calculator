import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { CALC_DRUGS, comboById } from '../data/drugs';
import { deleteHistoryCase, saveFavorite, uid, useStore } from '../state/store';
import { caseEventsCsv, caseSummaryText } from '../state/summary';
import { Btn, Card, H, M, Screen, hhmm, num, useTheme } from '../ui/kit';

export default function History() {
  const c = useTheme();
  const history = useStore(s => s.history);
  const settings = useStore(s => s.settings);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  return (
    <Screen>
      <M>只顯示你選擇保存在本機的案件。</M>
      {history.length === 0 ? <M>尚無保存的案件。</M> : null}
      {msg ? <M>{msg}</M> : null}
      {history.map(h => {
        const d = h.data;
        const text = caseSummaryText(d, h.events, settings, d.updatedAt);
        return (
          <Card key={d.id}>
            <H size={17}>{new Date(d.createdAt).toLocaleDateString()} {hhmm(d.anesthesiaStartAt)}｜{d.mode ?? '—'}</H>
            <M>{comboById(d.comboId ?? '')?.drugs.map(x => CALC_DRUGS[x].name).join(' + ')}｜{d.profile.age ?? '—'} 歲 {d.dosingWeight.kg ?? '—'} kg</M>
            <Btn kind="ghost" label={open === d.id ? '收合' : '查看摘要'} onPress={() => setOpen(open === d.id ? null : d.id)} />
            {open === d.id ? <Text selectable style={[{ color: c.ink, fontSize: 13, lineHeight: 19 }, num]}>{text}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Btn label="Copy Summary" style={{ flexGrow: 1 }} onPress={() => Clipboard.setStringAsync(text).then(() => setMsg('已複製摘要'), () => setMsg('無法複製'))} />
              <Btn label="Copy CSV" style={{ flexGrow: 1 }} onPress={() => Clipboard.setStringAsync(caseEventsCsv(d, h.events)).then(() => setMsg('已複製 CSV'), () => setMsg('無法複製'))} />
              <Btn label="Duplicate as Template" style={{ flexGrow: 1 }} onPress={() => {
                saveFavorite({ id: uid(), name: `範本 ${new Date(d.createdAt).toLocaleDateString()}`, sort: 0, mode: d.mode, depth: d.depth, comboId: d.comboId ?? 'P',
                  drugs: Object.fromEntries(Object.entries(d.drugs).map(([k, v]) => [k, { conc: v!.conc, unit: v!.unit, dose: v!.dose }])), dilution: '', stopPlan: '', scenario: '', notes: '' });
                setMsg('已存成收藏方案');
              }} />
              <Btn kind="danger" label="Delete Case" style={{ flexGrow: 1 }} onPress={() => Alert.alert('刪除此案件？', '無法復原。', [{ text: '取消', style: 'cancel' }, { text: '刪除', style: 'destructive', onPress: () => deleteHistoryCase(d.id) }])} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
