import React, { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { CALC_DRUGS, CalcDrugId, DRUG_ORDER, comboById } from '../data/drugs';
import { parseNumber, validateWeight } from '../engine/units';
import { getState, updateCase, useStore } from '../state/store';
import { DrugCalc, DrugCalcValue } from './DrugCalc';
import { Btn, Card, Chips, Field, M } from './kit';

export function QuickCalc() {
  const weights = useStore(s => s.settings.quickWeights);
  const [wText, setWText] = useState('60');
  const [drugs, setDrugs] = useState<CalcDrugId[]>(['propofol']);
  const live = useRef<Partial<Record<CalcDrugId, DrugCalcValue>>>({});
  const wp = parseNumber(wText);
  const wv = wp.kind === 'value' ? validateWeight(wp.value) : null;
  const w = wv && wv.ok ? wv.value : null;
  const wErr = wp.kind === 'invalid' ? '數字格式錯誤' : wv && !wv.ok ? wv.error : null;

  const toCase = (d: CalcDrugId) => {
    const cur = getState().current;
    const v = live.current[d];
    if (!cur) return Alert.alert('目前沒有案件');
    const combo = comboById(cur.comboId ?? '');
    if (!combo?.drugs.includes(d)) return Alert.alert('目前案件沒有使用此藥物');
    if (!v || v.conc == null) return Alert.alert('請先完成計算');
    Alert.alert('帶入目前 Case？', `${CALC_DRUGS[d].name}\n濃度：${v.conc} ${CALC_DRUGS[d].concUnit}\n劑量：${v.dose ?? '—'} ${v.unit}\n\n此計算使用體重 ${w ?? '—'} kg；案件給藥體重為 ${cur.dosingWeight.kg ?? '—'} kg。帶入後需在案件中重新確認濃度與給藥體重。`, [
      { text: '取消', style: 'cancel' },
      { text: '帶入（待確認）', onPress: () => updateCase(x => ({ ...x, drugs: { ...x.drugs, [d]: { conc: v.conc!, unit: v.unit, dose: v.dose, confirmed: false } } })) },
    ]);
  };

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <Field label="體重" unit="kg" value={wText} onChangeText={setWText} error={wErr} />
        <Chips options={weights.map(x => ({ value: x, label: `${x}` }))} value={w} onChange={x => setWText(String(x))} />
        <M>藥物（可多選）</M>
        <Chips multi options={DRUG_ORDER.map(d => ({ value: d, label: CALC_DRUGS[d].name }))} value={drugs}
          onChange={d => setDrugs(x => (x.includes(d) ? x.filter(y => y !== d) : DRUG_ORDER.filter(y => y === d || x.includes(y))))} />
      </Card>
      {drugs.map(d => (
        <View key={d} style={{ gap: 8 }}>
          <DrugCalc drug={d} weightKg={w} onChange={v => { live.current[d] = v; }} />
          <Btn kind="ghost" label={`把 ${CALC_DRUGS[d].name} 結果帶入目前 Case`} onPress={() => toCase(d)} />
        </View>
      ))}
    </View>
  );
}
