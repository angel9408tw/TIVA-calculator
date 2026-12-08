import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { CALC_DRUGS, CalcDrugId, DRUG_ORDER, comboById } from '../data/drugs';
import { dilutionFinalConc, dilutionFinalVolume, dilutionFromStock } from '../engine/calc';
import { ConcUnit, MassUnit, parseNumber } from '../engine/units';
import { getState, updateCase } from '../state/store';
import { Btn, Card, Chips, Field, H, M, Notice, Row, Screen, fmt } from '../ui/kit';

/** Preparation facts from the source conversation. Pending Clinical Review. */
const PREP: Record<CalcDrugId, { vial: string; stock: string; solvent: string; compat: string; stability: string; limits: string }> = {
  propofol: { vial: '1% 或 2% 乳劑', stock: '10 mg/mL（1%）、20 mg/mL（2%）', solvent: '待補（Pending Clinical Review）', compat: '待補', stability: '待補', limits: '乳劑；稀釋與保存依仿單與院內規範' },
  remimazolam: { vial: '20 mg/瓶（粉劑）', stock: '溶解後才有濃度', solvent: 'N/S（台灣仿單）', compat: "與 Lactated Ringer's、Acetated Ringer's 不相容", stability: '待補', limits: '溶解與稀釋分兩步；溶解後體積不等於加入的溶劑體積' },
  alfentanil: { vial: '待補', stock: '500 μg/mL', solvent: '待補', compat: '待補', stability: '待補', limits: '待補' },
  remifentanil: { vial: '1 mg、2 mg、5 mg（粉劑）', stock: '溶解後才有濃度', solvent: '待補', compat: '待補', stability: '待補', limits: 'FDA 仿單成人全麻手動輸注建議 50 μg/mL；10 μg/mL 為個人配製習慣' },
};

const v = (s: string) => { const p = parseNumber(s); return p.kind === 'value' ? p.value : NaN; };

export default function Dilution() {
  const [drug, setDrug] = useState<CalcDrugId>('remifentanil');
  const [mode, setMode] = useState<'A' | 'B' | 'C'>('A');
  const [f, setF] = useState<Record<string, string>>({ amount: '1', final: '100', target: '10', stock: '500' });
  const [mass, setMass] = useState<MassUnit>('mg');
  const [cu, setCu] = useState<ConcUnit>('μg/mL');
  const set = (k: string) => (s: string) => setF(x => ({ ...x, [k]: s }));
  const d = CALC_DRUGS[drug];
  const p = PREP[drug];

  let result: React.ReactNode = null;
  let finalConcUg: number | null = null;
  if (mode === 'A') {
    const r = dilutionFinalConc(v(f.amount), mass, v(f.final));
    if (r.ok) finalConcUg = r.value;
    result = r.ok ? <><Row label="最終濃度" value={`${fmt(r.value, 3)} μg/mL ＝ ${fmt(r.value / 1000, 4)} mg/mL`} strong /><M>此最終體積是「配製後總體積」，不是加入的稀釋液體積。</M></> : <Notice tone="warn">{r.error}</Notice>;
  } else if (mode === 'B') {
    const r = dilutionFinalVolume(v(f.amount), mass, { value: v(f.target), unit: cu });
    result = r.ok ? <><Row label="所需最終體積" value={`${fmt(r.value, 2)} mL`} strong /><M>是配製後的總體積；粉劑溶解後的體積可能大於加入的溶劑體積，請以刻度確認。</M></> : <Notice tone="warn">{r.error}</Notice>;
    if (r.ok) finalConcUg = v(f.target) * (cu === 'mg/mL' ? 1000 : 1);
  } else {
    const r = dilutionFromStock({ value: v(f.stock), unit: cu }, { value: v(f.target), unit: cu }, v(f.final));
    if (r.ok) finalConcUg = v(f.target) * (cu === 'mg/mL' ? 1000 : 1);
    result = r.ok ? <>
      <Row label="抽取原液" value={`${fmt(r.value.stockMl, 2)} mL`} strong />
      <Row label="加入稀釋液" value={`${fmt(r.value.diluentMl, 2)} mL`} strong />
      <Row label="最終配製體積" value={`${fmt(v(f.final), 2)} mL`} />
      <Row label="藥物總量" value={d.mass === 'mg' || r.value.amountUg >= 1000 ? `${fmt(r.value.amountUg / 1000, 3)} mg` : `${fmt(r.value.amountUg, 1)} μg`} />
    </> : <Notice tone="warn">{r.error}</Notice>;
  }

  const toCalc = () => {
    if (finalConcUg == null) return;
    const value = d.concUnit === 'mg/mL' ? finalConcUg / 1000 : finalConcUg;
    const cur = getState().current;
    if (!cur || !comboById(cur.comboId ?? '')?.drugs.includes(drug)) return Alert.alert('目前案件沒有使用此藥物', `計算結果：${fmt(value, 4)} ${d.concUnit}。可在 Calculator 的自訂濃度輸入。`);
    Alert.alert('帶入目前 Case？', `${d.name} 濃度 ${fmt(value, 4)} ${d.concUnit}。帶入後需重新確認 pump 速率。`, [
      { text: '取消', style: 'cancel' },
      { text: '帶入', onPress: () => updateCase(x => ({ ...x, drugs: { ...x.drugs, [drug]: { ...x.drugs[drug]!, conc: +value.toFixed(4), confirmed: false } } })) },
    ]);
  };

  return (
    <Screen>
      <Chips options={DRUG_ORDER.map(x => ({ value: x, label: CALC_DRUGS[x].name }))} value={drug} onChange={setDrug} />
      <Card accent={d.color}>
        <H size={17}>{d.name} 配製資訊</H>
        <Row label="常用 vial 規格" value={p.vial} />
        <Row label="原始濃度" value={p.stock} />
        <Row label="官方建議溶劑" value={p.solvent} />
        <Row label="相容性" value={p.compat} />
        <Row label="配製後保存期限" value={p.stability} />
        <Row label="使用限制" value={p.limits} />
        {drug === 'remimazolam' ? <Notice>台灣仿單（Pending Clinical Review）：{'\n'}步驟 1 溶解：20 mg 加 4.1 mL N/S → 5 mg/mL（全麻）；鎮靜用加 8.2 mL N/S → 2.5 mg/mL。{'\n'}步驟 2 稀釋：取 5 mg/mL 4 mL ＋ N/S 6 mL → 2 mg/mL；或 4 mL ＋ N/S 16 mL → 1 mg/mL。{'\n'}步驟 2 可用 Mode C 計算。</Notice> : null}
        <M>Pending Clinical Review；以仿單及院內規範為準。</M>
      </Card>
      <Chips options={[{ value: 'A' as const, label: 'A 藥量＋體積→濃度' }, { value: 'B' as const, label: 'B 藥量＋濃度→體積' }, { value: 'C' as const, label: 'C 原液→稀釋' }]} value={mode} onChange={setMode} />
      <Card>
        {mode !== 'C' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Field label="藥量" unit={mass} value={f.amount} onChangeText={set('amount')} />
            <Chips options={[{ value: 'mg' as MassUnit, label: 'mg' }, { value: 'μg' as MassUnit, label: 'μg' }]} value={mass} onChange={setMass} />
          </View>
        ) : null}
        {mode === 'C' ? <Field label="原液濃度" unit={cu} value={f.stock} onChangeText={set('stock')} /> : null}
        {mode !== 'A' ? <Field label="目標濃度" unit={cu} value={f.target} onChangeText={set('target')} /> : null}
        {mode !== 'A' ? <Chips options={[{ value: 'mg/mL' as ConcUnit, label: 'mg/mL' }, { value: 'μg/mL' as ConcUnit, label: 'μg/mL' }]} value={cu} onChange={setCu} /> : null}
        {mode !== 'B' ? <Field label="最終配製體積" unit="mL" value={f.final} onChangeText={set('final')} /> : null}
      </Card>
      <Card>{result}</Card>
      <Btn kind="primary" label="把濃度帶入 Calculator／Case" disabled={finalConcUg == null} onPress={toCalc} />
    </Screen>
  );
}
