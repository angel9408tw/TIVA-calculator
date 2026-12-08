import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { CALC_DRUGS, CalcDrugId } from '../data/drugs';
import { doseFromRate, infusionOutputs, rateFromDose, vialsPerHour } from '../engine/calc';
import { Conc, DOSE_RATE, DoseRateUnit, parseNumber, ugPerHrToDoseRate } from '../engine/units';
import { useStore } from '../state/store';
import { BigNumber, Card, Chips, DrugTag, Field, M, Notice, Row, fmt, useTheme } from './kit';

const POINTS: Partial<Record<DoseRateUnit, number[]>> = {
  'μg/kg/min': [0.05, 0.1, 0.15, 0.2, 0.25, 0.5, 1, 2],
  'μg/kg/hr': [3, 6, 9, 12, 15, 30, 60, 120],
  'mg/kg/hr': [0.1, 0.2, 0.5, 1, 1.5, 2, 3, 6],
  'mg/min': [0.1, 0.5, 1, 1.5, 2, 2.5, 6, 12],
};
const PROPOFOL_POINTS = [25, 50, 75, 100, 125, 150, 175, 200];

export interface DrugCalcValue {
  conc: number | null;
  unit: DoseRateUnit;
  dose: number | null;
  rateMlHr: number | null;
}

export function DrugCalc({ drug, weightKg, initial, onChange, showTable = true }: {
  drug: CalcDrugId; weightKg: number | null; initial?: Partial<DrugCalcValue>; onChange?: (v: DrugCalcValue) => void; showTable?: boolean;
}) {
  const d = CALC_DRUGS[drug];
  const c = useTheme();
  const settings = useStore(s => s.settings);
  const digits = settings.decimals;
  const [concText, setConcText] = useState(String(initial?.conc ?? settings.defaultConc[drug] ?? d.defaultConc));
  const [concChanged, setConcChanged] = useState(false);
  const [unit, setUnit] = useState<DoseRateUnit>(initial?.unit ?? d.rateUnits[0]);
  const [doseText, setDoseText] = useState(initial?.dose != null ? String(initial.dose) : '');
  const [rateText, setRateText] = useState(initial?.rateMlHr != null ? String(initial.rateMlHr) : '');
  const [lead, setLead] = useState<'dose' | 'rate'>(initial?.rateMlHr != null && initial?.dose == null ? 'rate' : 'dose');

  const cp = parseNumber(concText);
  const conc: Conc | null = cp.kind === 'value' ? { value: cp.value, unit: d.concUnit } : null;
  const concError = cp.kind === 'invalid' ? '數字格式錯誤' : cp.kind === 'value' && cp.value <= 0 ? '濃度必須大於 0' : cp.kind === 'empty' ? '請輸入濃度' : null;
  const needsWeight = DOSE_RATE[unit].perKg;

  const result = useMemo(() => {
    if (!conc || concError) return { dose: null as number | null, rate: null as number | null, error: null as string | null };
    if (lead === 'dose') {
      const p = parseNumber(doseText);
      if (p.kind === 'empty') return { dose: null, rate: null, error: null };
      if (p.kind === 'invalid') return { dose: null, rate: null, error: '劑量格式錯誤' };
      const r = rateFromDose({ dose: p.value, unit, weightKg, conc });
      return r.ok ? { dose: p.value, rate: r.value, error: null } : { dose: p.value, rate: null, error: r.error };
    }
    const p = parseNumber(rateText);
    if (p.kind === 'empty') return { dose: null, rate: null, error: null };
    if (p.kind === 'invalid') return { dose: null, rate: null, error: '速率格式錯誤' };
    const r = doseFromRate({ rateMlHr: p.value, unit, weightKg, conc });
    return r.ok ? { dose: r.value, rate: p.value, error: null } : { dose: null, rate: p.value, error: r.error };
  }, [conc?.value, concError, lead, doseText, rateText, unit, weightKg]);

  useEffect(() => {
    onChange?.({ conc: conc?.value ?? null, unit, dose: result.dose, rateMlHr: result.rate });
  }, [conc?.value, unit, result.dose, result.rate]);

  const out = conc && result.rate != null ? infusionOutputs(result.rate, conc, weightKg) : null;
  const o = out && out.ok ? out.value : null;

  const switchUnit = (u: DoseRateUnit) => {
    // keep the pump rate; convert the dose into the new unit (or clear it if impossible)
    if (o) {
      const nd = ugPerHrToDoseRate(o.ugPerHr, u, weightKg);
      setDoseText(nd.ok ? String(+nd.value.toFixed(4)) : '');
    } else setDoseText('');
    setLead('dose');
    setUnit(u);
  };

  const factor = conc ? rateFromDose({ dose: 1, unit, weightKg: needsWeight ? 1 : null, conc }) : null;
  const points = drug === 'propofol' && unit === 'μg/kg/min' ? PROPOFOL_POINTS : POINTS[unit] ?? [];

  return (
    <Card accent={d.color}>
      <DrugTag id={drug} size="lg" />
      <M>藥液濃度（{d.concUnit}）</M>
      <Chips options={d.concOptions.map(v => ({ value: v, label: `${v}` }))} value={conc?.value ?? null}
        onChange={v => { setConcText(String(v)); setConcChanged(true); }} />
      <Field label="自訂濃度" value={concText} onChangeText={s => { setConcText(s); setConcChanged(true); }} unit={d.concUnit} error={concError} />
      {concChanged ? <Notice tone="warn">濃度已變更，請重新確認 pump 速率。</Notice> : null}
      <M>劑量單位</M>
      <Chips options={d.rateUnits.map(u => ({ value: u, label: u }))} value={unit} onChange={switchUnit} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Field label="輸注劑量" unit={unit} value={lead === 'dose' ? doseText : result.dose != null ? String(+result.dose.toFixed(4)) : ''}
          onChangeText={s => { setLead('dose'); setDoseText(s); }} error={lead === 'dose' ? result.error : null} />
        <Field label="Pump 速率" unit="mL/hr" value={lead === 'rate' ? rateText : result.rate != null ? String(+result.rate.toFixed(2)) : ''}
          onChangeText={s => { setLead('rate'); setRateText(s); }} error={lead === 'rate' ? result.error : null} />
      </View>
      {needsWeight && weightKg == null ? <Notice tone="warn">此單位需要給藥計算體重。</Notice> : null}
      <BigNumber value={result.rate != null ? fmt(result.rate, 2) : '—'} unit="mL/hr" color={d.color} />
      {o ? (
        <View>
          <Row label="每公斤劑量" value={o.ugPerKgPerMin != null ? (d.mass === 'mg' ? `${fmt(o.ugPerKgPerMin, 2)} μg/kg/min · ${fmt((o.ugPerKgPerMin * 60) / 1000, 3)} mg/kg/hr` : `${fmt(o.ugPerKgPerMin, 3)} μg/kg/min`) : '需體重'} />
          <Row label="每分鐘總劑量" value={d.mass === 'mg' ? `${fmt(o.ugPerMin / 1000, 3)} mg/min` : `${fmt(o.ugPerMin, digits)} μg/min`} />
          <Row label="每小時總劑量" value={d.mass === 'mg' ? `${fmt(o.ugPerHr / 1000, digits)} mg/hr` : `${fmt(o.ugPerHr, 1)} μg/hr（${fmt(o.ugPerHr / 1000, 3)} mg/hr）`} />
          {d.vialMg ? <Row label={`Vial 消耗（${settings.vialMg} mg/vial）`} value={(() => { const r = vialsPerHour(o.ugPerHr, settings.vialMg * 1000); return r.ok ? `${fmt(r.value, 2)} vial/hr` : '—'; })()} /> : null}
        </View>
      ) : null}
      {factor && factor.ok ? <M>心算：mL/hr = 劑量{needsWeight ? ' × 體重' : ''} × {fmt(factor.value, 4)}（{conc!.value} {d.concUnit}，{unit}）</M> : null}
      {showTable && conc && points.length && (!needsWeight || weightKg) ? (
        <View style={{ marginTop: 4 }}>
          <M style={{ fontWeight: '700', color: c.ink }}>Dose → mL/hr 對照（換算點，非建議劑量）</M>
          {points.map(p => {
            const r = rateFromDose({ dose: p, unit, weightKg, conc });
            return <Row key={p} label={`${p} ${unit}`} value={r.ok ? `${fmt(r.value, 2)} mL/hr` : '—'} />;
          })}
        </View>
      ) : null}
    </Card>
  );
}
