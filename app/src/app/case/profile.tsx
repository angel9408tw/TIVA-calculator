import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { FORMULAS, bmi, ibwDevine, lbwJanmahasatian } from '../../engine/anthropometrics';
import { parseNumber, validateWeight } from '../../engine/units';
import { updateCase, useStore } from '../../state/store';
import { AIRWAY_LABEL, Airway, CaseData, RISKS, RiskKey, STIM_LABEL, Stimulation, VENT_LABEL, Ventilation, WeightKind } from '../../state/types';
import { NoCase } from '../../ui/NoCase';
import { Btn, Card, Chips, Field, H, M, Notice, Row, Screen, Steps, fmt } from '../../ui/kit';
import { clockText, parseClock } from '../../ui/time';

type NumKey = 'age' | 'weightKg' | 'heightCm' | 'expectedDurationMin';
type TimeKey = 'expectedEndAt' | 'expectedExtubationAt';

export default function ProfileStep() {
  const cur = useStore(s => s.current);
  const [txt, setTxt] = useState<Record<string, string>>(() => {
    const p = cur?.profile;
    const s = (v: number | null | undefined) => (v == null ? '' : String(v));
    return {
      age: s(p?.age), weightKg: s(p?.weightKg), heightCm: s(p?.heightCm), expectedDurationMin: s(p?.expectedDurationMin),
      expectedEndAt: clockText(p?.expectedEndAt), expectedExtubationAt: clockText(p?.expectedExtubationAt), custom: s(cur?.dosingWeight.kind === 'custom' ? cur.dosingWeight.kg : null),
    };
  });
  if (!cur) return <NoCase />;
  const p = cur.profile;

  const setP = (fn: (p: CaseData['profile']) => CaseData['profile']) =>
    updateCase(x => ({ ...x, profile: fn(x.profile), dosingWeight: { ...x.dosingWeight, confirmed: false } }));
  const numErr = (k: string) => (parseNumber(txt[k]).kind === 'invalid' ? '數字格式錯誤' : null);
  const onNum = (k: NumKey) => (s: string) => {
    setTxt(t => ({ ...t, [k]: s }));
    const v = parseNumber(s);
    setP(pr => ({ ...pr, [k]: v.kind === 'value' && v.value > 0 ? v.value : null }));
  };
  const onTime = (k: TimeKey) => (s: string) => {
    setTxt(t => ({ ...t, [k]: s }));
    setP(pr => ({ ...pr, [k]: parseClock(s) }));
  };

  const b = p.weightKg && p.heightCm ? bmi(p.weightKg, p.heightCm) : null;
  const ibw = p.sex && p.heightCm ? ibwDevine(p.sex, p.heightCm) : null;
  const lbw = p.sex && p.weightKg && p.heightCm ? lbwJanmahasatian(p.sex, p.weightKg, p.heightCm) : null;
  const candidates: Record<WeightKind, number | null> = {
    TBW: p.weightKg, IBW: ibw?.ok ? +ibw.value.toFixed(1) : null, LBW: lbw?.ok ? +lbw.value.toFixed(1) : null,
    custom: (() => { const v = parseNumber(txt.custom); return v.kind === 'value' ? v.value : null; })(),
  };
  const dw = cur.dosingWeight;
  const dwValid = validateWeight(candidates[dw.kind]);

  return (
    <Screen>
      <Steps step={2} total={6} label="Patient Profile" />
      <Notice>不需輸入姓名、身分證字號或病歷號。</Notice>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Field label="年齡" unit="歲" value={txt.age} onChangeText={onNum('age')} keyboard="number-pad" error={numErr('age')} />
          <Field label="體重（TBW）" unit="kg" value={txt.weightKg} onChangeText={onNum('weightKg')} error={numErr('weightKg')} />
          <Field label="身高" unit="cm" value={txt.heightCm} onChangeText={onNum('heightCm')} error={numErr('heightCm')} />
        </View>
        <M>性別</M>
        <Chips options={[{ value: 'male' as const, label: '男' }, { value: 'female' as const, label: '女' }]} value={p.sex} onChange={v => setP(pr => ({ ...pr, sex: v }))} />
        <M>ASA classification</M>
        <Chips options={['I', 'II', 'III', 'IV', 'V', 'I E', 'II E', 'III E', 'IV E', 'V E'].map(v => ({ value: v, label: v }))} value={p.asa} onChange={v => setP(pr => ({ ...pr, asa: v }))} />
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Field label="預計手術時間" unit="min" value={txt.expectedDurationMin} onChangeText={onNum('expectedDurationMin')} keyboard="number-pad" error={numErr('expectedDurationMin')} />
          <Field label="預計手術結束（HH:MM）" value={txt.expectedEndAt} onChangeText={onTime('expectedEndAt')} keyboard="default" placeholder="15:30" error={txt.expectedEndAt && p.expectedEndAt == null ? '時間格式 HH:MM' : null} />
          <Field label="預計拔管（HH:MM）" value={txt.expectedExtubationAt} onChangeText={onTime('expectedExtubationAt')} keyboard="default" placeholder="15:40" error={txt.expectedExtubationAt && p.expectedExtubationAt == null ? '時間格式 HH:MM' : null} />
        </View>
        <M>手術刺激程度</M>
        <Chips options={(Object.keys(STIM_LABEL) as Stimulation[]).map(v => ({ value: v, label: STIM_LABEL[v] }))} value={p.stimulation} onChange={v => setP(pr => ({ ...pr, stimulation: v }))} />
        <M>氣道方式</M>
        <Chips options={(Object.keys(AIRWAY_LABEL) as Airway[]).map(v => ({ value: v, label: AIRWAY_LABEL[v] }))} value={cur.airway} onChange={v => updateCase(x => ({ ...x, airway: v }))} />
        <M>通氣方式</M>
        <Chips options={(Object.keys(VENT_LABEL) as Ventilation[]).map(v => ({ value: v, label: VENT_LABEL[v] }))} value={cur.ventilation} onChange={v => updateCase(x => ({ ...x, ventilation: v }))} />
      </Card>
      <Card>
        <H size={17}>風險因子</H>
        <Chips multi options={RISKS.map(([k, l]) => ({ value: k as RiskKey, label: l }))} value={p.risks}
          onChange={v => setP(pr => ({ ...pr, risks: pr.risks.includes(v) ? pr.risks.filter(r => r !== v) : [...pr.risks, v] }))} />
      </Card>
      <Card>
        <H size={17}>體重指標</H>
        <Row label="BMI" value={b?.ok ? `${fmt(b.value, 1)} kg/m²` : '—'} />
        <Row label="IBW" value={ibw?.ok ? `${fmt(ibw.value, 1)} kg` : '—'} />
        <Row label="LBW" value={lbw?.ok ? `${fmt(lbw.value, 1)} kg` : '—'} />
        <M>{FORMULAS.bmi}{'\n'}{FORMULAS.ibw}{'\n'}{FORMULAS.lbw}</M>
      </Card>
      <Card>
        <H size={17}>給藥計算體重</H>
        <M>由醫師選擇並確認；App 不會自動在 TBW、IBW、LBW 之間切換。</M>
        <Chips options={(['TBW', 'IBW', 'LBW', 'custom'] as WeightKind[]).map(k => ({ value: k, label: k === 'custom' ? '自訂' : `${k} ${candidates[k] != null ? fmt(candidates[k], 1) + ' kg' : ''}` }))}
          value={dw.kind} onChange={k => updateCase(x => ({ ...x, dosingWeight: { kind: k, kg: null, confirmed: false } }))} />
        {dw.kind === 'custom' ? <Field label="自訂給藥體重" unit="kg" value={txt.custom} onChangeText={s => { setTxt(t => ({ ...t, custom: s })); updateCase(x => ({ ...x, dosingWeight: { ...x.dosingWeight, confirmed: false } })); }} error={numErr('custom')} /> : null}
        {dw.confirmed ? <Notice>已確認給藥計算體重：{dw.kind} {fmt(dw.kg, 1)} kg</Notice> : null}
        <Btn kind="primary" label={dwValid.ok ? `確認使用 ${dw.kind} ${fmt(dwValid.value, 1)} kg` : '請先輸入可用的體重'} disabled={!dwValid.ok}
          onPress={() => dwValid.ok && updateCase(x => ({ ...x, dosingWeight: { kind: dw.kind, kg: dwValid.value, confirmed: true } }))} />
      </Card>
      <Btn big kind="primary" label="下一步：Drug Selection" disabled={!dw.confirmed} onPress={() => router.push('/case/drugs')} />
    </Screen>
  );
}
