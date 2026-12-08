import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { CALC_DRUGS, CalcDrugId, DRUG_ORDER } from '../data/drugs';
import { bolusFromAmount, bolusFromPerKg, bolusFromVolume } from '../engine/calc';
import { parseNumber } from '../engine/units';
import { useStore } from '../state/store';
import { Btn, Card, Chips, Field, M, Notice, Row, Screen, fmt } from '../ui/kit';

export default function Bolus() {
  const cur = useStore(s => s.current);
  const defaults = useStore(s => s.settings.defaultConc);
  const [drug, setDrug] = useState<CalcDrugId>('propofol');
  const [mode, setMode] = useState<'perKg' | 'amount' | 'mL'>('perKg');
  const [f, setF] = useState<Record<string, string>>(() => ({ w: cur?.dosingWeight.kg ? String(cur.dosingWeight.kg) : '', conc: String(defaults.propofol), x: '' }));
  const d = CALC_DRUGS[drug];
  const n = (s: string) => { const p = parseNumber(s); return p.kind === 'value' ? p.value : NaN; };
  const conc = { value: n(f.conc), unit: d.concUnit };
  const w = n(f.w);
  const r = mode === 'perKg' ? bolusFromPerKg({ dose: n(f.x), unit: d.bolusUnit, weightKg: w, conc })
    : mode === 'amount' ? bolusFromAmount({ amount: n(f.x), unit: d.mass, conc, weightKg: w }) : bolusFromVolume({ volumeMl: n(f.x), conc, weightKg: w });
  const m = (ug: number) => (d.mass === 'mg' ? `${fmt(ug / 1000, 3)} mg` : `${fmt(ug, 1)} μg`);

  return (
    <Screen>
      <Chips options={DRUG_ORDER.map(x => ({ value: x, label: CALC_DRUGS[x].name }))} value={drug} onChange={x => { setDrug(x); setF(s => ({ ...s, conc: String(defaults[x]) })); }} />
      <Card accent={d.color}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Field label="病人體重" unit="kg" value={f.w} onChangeText={s => setF(x => ({ ...x, w: s }))} />
          <Field label="藥物濃度" unit={d.concUnit} value={f.conc} onChangeText={s => setF(x => ({ ...x, conc: s }))} />
        </View>
        <Chips options={[{ value: 'perKg' as const, label: d.bolusUnit }, { value: 'amount' as const, label: d.mass }, { value: 'mL' as const, label: 'mL' }]} value={mode} onChange={setMode} />
        <Field label="Bolus" unit={mode === 'perKg' ? d.bolusUnit : mode === 'amount' ? d.mass : 'mL'} value={f.x} onChangeText={s => setF(x => ({ ...x, x: s }))} />
      </Card>
      <Card>
        {r.ok ? (
          <>
            <Row label="Bolus 總劑量" value={m(r.value.ug)} strong />
            <Row label="實際注射體積" value={`${fmt(r.value.volumeMl, 2)} mL`} strong />
            <Row label="每公斤劑量" value={r.value.ugPerKg != null ? `${fmt(r.value.ugPerKg / (d.mass === 'mg' ? 1000 : 1), 3)} ${d.bolusUnit}` : '需體重'} />
          </>
        ) : <M>{parseNumber(f.x).kind === 'empty' ? '請輸入 bolus。' : r.error}</M>}
      </Card>
      <Notice>這是計算結果，不代表已給藥。要記錄實際給藥，請在 Active Case 的藥物卡片按「Bolus」並確認。</Notice>
      {cur?.status === 'active' ? <Btn kind="primary" label="前往 Active Case 記錄" onPress={() => router.navigate('/case')} /> : null}
    </Screen>
  );
}
