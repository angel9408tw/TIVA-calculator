import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { endCase, saveFavorite, uid, updateCase, useStore } from '../../state/store';
import { caseEventsCsv, caseSummaryText } from '../../state/summary';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, Field, H, M, Notice, Screen, num, useTheme } from '../../ui/kit';

export default function Summary() {
  const c = useTheme();
  const cur = useStore(s => s.current);
  const events = useStore(s => s.events);
  const settings = useStore(s => s.settings);
  const [msg, setMsg] = useState('');
  if (!cur) return <NoCase />;
  const text = caseSummaryText(cur, events, settings);
  const copy = async (s: string, label: string) => { try { await Clipboard.setStringAsync(s); setMsg(`已複製${label}`); } catch { setMsg('無法複製'); } };

  return (
    <Screen>
      <Card>
        <H size={17}>Case Summary</H>
        <Text selectable style={[{ color: c.ink, fontSize: 14, lineHeight: 21 }, num]}>{text}</Text>
      </Card>
      <Field label="備註" value={cur.notes} onChangeText={s => updateCase(x => ({ ...x, notes: s }))} keyboard="default" multiline />
      <Btn label="Copy Summary（純文字）" onPress={() => copy(text, '摘要')} />
      <Btn label="Copy CSV（用藥事件）" onPress={() => copy(caseEventsCsv(cur, events), ' CSV')} />
      <Btn label="Export PDF" sub="尚未完成" disabled onPress={() => {}} />
      {msg ? <M>{msg}</M> : null}
      <Btn label="Duplicate as Template（存成收藏方案）" onPress={() => {
        saveFavorite({
          id: uid(), name: `範本 ${new Date().toLocaleDateString()}`, sort: 0, mode: cur.mode, depth: cur.depth, comboId: cur.comboId ?? 'P',
          drugs: Object.fromEntries(Object.entries(cur.drugs).map(([k, v]) => [k, { conc: v!.conc, unit: v!.unit, dose: v!.dose }])),
          dilution: '', stopPlan: '', scenario: '', notes: '由案件建立；只保留濃度與每公斤劑量，不保留 mL/hr。',
        });
        setMsg('已存成收藏方案（不含病人資料與 mL/hr）');
      }} />
      <Notice>匯出與複製都只在你按下按鈕時執行。資料不會傳送到外部服務。</Notice>
      <Btn big kind="primary" label="結束案件並存入 Case History" onPress={() => Alert.alert('結束案件', '案件將存在本機 Case History。', [
        { text: '取消', style: 'cancel' }, { text: '結束並保存', onPress: async () => { await endCase(true); router.dismissAll(); router.navigate('/'); } },
      ])} />
      <Btn kind="danger" label="結束案件，不保存" onPress={() => Alert.alert('結束且不保存？', '所有紀錄會從本機刪除，無法復原。建議先複製摘要。', [
        { text: '取消', style: 'cancel' }, { text: '刪除並結束', style: 'destructive', onPress: async () => { await endCase(false); router.dismissAll(); router.navigate('/'); } },
      ])} />
      {settings.keepHistory ? null : <M>Case History 預設不保存；只有選擇「存入 Case History」才會保留在本機。</M>}
    </Screen>
  );
}
