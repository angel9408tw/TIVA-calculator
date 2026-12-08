import {
  bolusFromAmount,
  bolusFromPerKg,
  bolusFromVolume,
  dilutionFinalConc,
  dilutionFinalVolume,
  dilutionFromStock,
  doseFromRate,
  doseFromVolume,
  rateFromDose,
  vialsPerHour,
} from '../src/engine/calc';
import { bmi, ibwDevine, lbwJanmahasatian } from '../src/engine/anthropometrics';
import { InfusionEvent, clockWarnings, editEvent, isLikelyDuplicate, summarizeDrug, voidEvent } from '../src/engine/infusion';
import { alfentanilStopRow } from '../src/engine/emergence';
import { DoseRateUnit, doseRateToUgPerHr, parseNumber, ugPerHrToDoseRate } from '../src/engine/units';

const v = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 1, 0, 0);
let n = 0;
const ev = (p: Partial<InfusionEvent> & Pick<InfusionEvent, 'type' | 't'>): InfusionEvent => ({
  id: `e${++n}`, caseId: 'c1', drugId: 'd', recordedAt: p.t, ...p,
});

describe('Spec unit tests 1–14', () => {
  test('1 Propofol 10 mg/mL, 40 kg, 30 mL/hr → 125 μg/kg/min = 7.5 mg/kg/hr', () => {
    const conc = { value: 10, unit: 'mg/mL' as const };
    expect(v(doseFromRate({ rateMlHr: 30, unit: 'μg/kg/min', weightKg: 40, conc }))).toBeCloseTo(125, 10);
    expect(v(doseFromRate({ rateMlHr: 30, unit: 'mg/kg/hr', weightKg: 40, conc }))).toBeCloseTo(7.5, 10);
  });
  test('2 Remifentanil 10 μg/mL, 40 kg, 0.05 μg/kg/min → 12 mL/hr', () => {
    expect(v(rateFromDose({ dose: 0.05, unit: 'μg/kg/min', weightKg: 40, conc: { value: 10, unit: 'μg/mL' } }))).toBeCloseTo(12, 10);
  });
  test('3 Remifentanil 10 μg/mL, 60 kg, 0.1 μg/kg/min → 36 mL/hr', () => {
    expect(v(rateFromDose({ dose: 0.1, unit: 'μg/kg/min', weightKg: 60, conc: { value: 10, unit: 'μg/mL' } }))).toBeCloseTo(36, 10);
  });
  test('4 Alfentanil 100 μg/mL, 40 kg, 0.5 μg/kg/min → 12 mL/hr', () => {
    expect(v(rateFromDose({ dose: 0.5, unit: 'μg/kg/min', weightKg: 40, conc: { value: 100, unit: 'μg/mL' } }))).toBeCloseTo(12, 10);
  });
  test('5 Byfavo 2 mg/mL, 40 kg, 1 mg/kg/hr → 20 mL/hr', () => {
    expect(v(rateFromDose({ dose: 1, unit: 'mg/kg/hr', weightKg: 40, conc: { value: 2, unit: 'mg/mL' } }))).toBeCloseTo(20, 10);
  });
  test('6 Byfavo 2 mg/mL, 1 mg/min → 30 mL/hr (no weight needed)', () => {
    expect(v(rateFromDose({ dose: 1, unit: 'mg/min', conc: { value: 2, unit: 'mg/mL' } }))).toBeCloseTo(30, 10);
  });
  test('7 Alfentanil 100 μg/mL, 3 mL, 40 kg → 300 μg = 7.5 μg/kg', () => {
    const r = v(doseFromVolume(3, { value: 100, unit: 'μg/mL' }, 40));
    expect(r.ug).toBeCloseTo(300, 10);
    expect(r.ug / 1000).toBeCloseTo(0.3, 10);
    expect(r.ugPerKg).toBeCloseTo(7.5, 10);
  });
  test('8 Remifentanil 1 mg in 100 mL → 10 μg/mL', () => {
    expect(v(dilutionFinalConc(1, 'mg', 100))).toBeCloseTo(10, 10);
  });
  test('9 Propofol 30 mL/hr × 20 min then 15 mL/hr × 20 min → 15 mL, 150 mg', () => {
    const conc = { value: 10, unit: 'mg/mL' as const };
    const s = summarizeDrug([ev({ type: 'start', t: T0, rateMlHr: 30, conc }), ev({ type: 'rate', t: T0 + 20 * MIN, rateMlHr: 15 })], 'd', T0 + 40 * MIN);
    expect(s.infusedMl).toBeCloseTo(15, 10);
    expect(s.infusionUg / 1000).toBeCloseTo(150, 10);
    expect(s.segments).toHaveLength(2);
  });
  test('10 Test 9 plus a 20 mg bolus → 170 mg', () => {
    const conc = { value: 10, unit: 'mg/mL' as const };
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 30, conc }), ev({ type: 'rate', t: T0 + 20 * MIN, rateMlHr: 15 }),
      ev({ type: 'bolus', t: T0 + 30 * MIN, bolusMl: v(bolusFromAmount({ amount: 20, unit: 'mg', conc })).volumeMl }),
    ], 'd', T0 + 40 * MIN);
    expect(s.totalUg / 1000).toBeCloseTo(170, 10);
  });
  test('11 Syringe 50 mL, 20 mL used, 15 mL/hr → 30 mL left, 120 min', () => {
    const conc = { value: 10, unit: 'mg/mL' as const };
    // 20 mL used at 15 mL/hr = 80 min
    const s = summarizeDrug([ev({ type: 'start', t: T0, rateMlHr: 15, conc, syringe: { capacityMl: 50, fillMl: 50, primingMl: 0 } })], 'd', T0 + 80 * MIN);
    expect(s.syringe!.remainingMl).toBeCloseTo(30, 10);
    expect(s.syringe!.minutesToEmpty).toBeCloseTo(120, 10);
  });
  test('12 Alfentanil 100 μg/mL, 40 kg, bolus 5 μg/kg → 200 μg = 2 mL', () => {
    const r = v(bolusFromPerKg({ dose: 5, unit: 'μg/kg', weightKg: 40, conc: { value: 100, unit: 'μg/mL' } }));
    expect(r.ug).toBeCloseTo(200, 10);
    expect(r.volumeMl).toBeCloseTo(2, 10);
  });
  test('13 Byfavo 2 mg/mL, bolus 2.5 mg → 1.25 mL', () => {
    expect(v(bolusFromAmount({ amount: 2.5, unit: 'mg', conc: { value: 2, unit: 'mg/mL' } })).volumeMl).toBeCloseTo(1.25, 10);
  });
  test('14 Remifentanil 10 μg/mL 12 mL/hr 15 min, pause 10 min, 15 min → 6 mL, 60 μg', () => {
    const conc = { value: 10, unit: 'μg/mL' as const };
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 12, conc }), ev({ type: 'pause', t: T0 + 15 * MIN }), ev({ type: 'resume', t: T0 + 25 * MIN }),
    ], 'd', T0 + 40 * MIN);
    expect(s.infusedMl).toBeCloseTo(6, 10);
    expect(s.infusionUg).toBeCloseTo(60, 10);
    expect(s.runningMinutes).toBeCloseTo(30, 10);
  });
});

describe('Round trips and units', () => {
  const units: DoseRateUnit[] = ['μg/kg/min', 'μg/kg/hr', 'mg/kg/hr', 'μg/min', 'μg/hr', 'mg/min', 'mg/hr'];
  test.each(units)('dose → rate → dose is identical for %s', unit => {
    for (const conc of [{ value: 10, unit: 'mg/mL' as const }, { value: 10, unit: 'μg/mL' as const }, { value: 2, unit: 'mg/mL' as const }]) {
      for (const w of [3.5, 40, 72.3]) {
        const rate = v(rateFromDose({ dose: 1.234, unit, weightKg: w, conc }));
        expect(v(doseFromRate({ rateMlHr: rate, unit, weightKg: w, conc }))).toBeCloseTo(1.234, 9);
      }
    }
  });
  test('mg vs μg are 1000× apart, never confused', () => {
    expect(v(doseRateToUgPerHr(1, 'mg/hr'))).toBe(1000);
    expect(v(doseRateToUgPerHr(1, 'μg/hr'))).toBe(1);
    expect(v(ugPerHrToDoseRate(6000, 'mg/kg/hr', 60))).toBeCloseTo(0.1, 12);
    expect(v(ugPerHrToDoseRate(6000, 'μg/kg/min', 60))).toBeCloseTo(1 + 2/3, 12);
  });
  test('100 μg/kg/min = 6 mg/kg/hr', () => {
    expect(v(ugPerHrToDoseRate(v(doseRateToUgPerHr(100, 'μg/kg/min', 70)), 'mg/kg/hr', 70))).toBeCloseTo(6, 12);
  });
  test('changing weight changes per-kg dose for a fixed pump rate', () => {
    const conc = { value: 10, unit: 'mg/mL' as const };
    expect(v(doseFromRate({ rateMlHr: 30, unit: 'μg/kg/min', weightKg: 50, conc }))).toBeCloseTo(100, 10);
    expect(v(doseFromRate({ rateMlHr: 30, unit: 'μg/kg/min', weightKg: 40, conc }))).toBeCloseTo(125, 10);
  });
  test('changing concentration changes rate', () => {
    expect(v(rateFromDose({ dose: 100, unit: 'μg/kg/min', weightKg: 60, conc: { value: 20, unit: 'mg/mL' } }))).toBeCloseTo(18, 10);
  });
  test('vials per hour (20 mg vial)', () => {
    expect(v(vialsPerHour(v(doseRateToUgPerHr(1, 'mg/min')), 20_000))).toBeCloseTo(3, 10);
  });
});

describe('Rejects invalid input', () => {
  const conc = { value: 10, unit: 'mg/mL' as const };
  test.each([[-60], [0], [NaN], [Infinity], [undefined]])('weight %p', w => {
    expect(rateFromDose({ dose: 1, unit: 'μg/kg/min', weightKg: w as number, conc }).ok).toBe(false);
  });
  test.each([[0], [-1], [NaN], [Infinity]])('concentration %p', c => {
    expect(rateFromDose({ dose: 1, unit: 'mg/min', conc: { value: c, unit: 'mg/mL' } }).ok).toBe(false);
  });
  test('negative dose and rate', () => {
    expect(rateFromDose({ dose: -1, unit: 'mg/min', conc }).ok).toBe(false);
    expect(doseFromRate({ rateMlHr: -1, unit: 'mg/min', conc }).ok).toBe(false);
  });
  test('zero dose is valid and gives 0 mL/hr', () => {
    expect(v(rateFromDose({ dose: 0, unit: 'mg/min', conc }))).toBe(0);
  });
  test('blank vs 0 vs invalid text', () => {
    expect(parseNumber('')).toEqual({ kind: 'empty' });
    expect(parseNumber('  ')).toEqual({ kind: 'empty' });
    expect(parseNumber('0')).toEqual({ kind: 'value', value: 0 });
    expect(parseNumber('1e400').kind).toBe('invalid');
    expect(parseNumber('abc').kind).toBe('invalid');
    expect(parseNumber('1,000.5')).toEqual({ kind: 'value', value: 1000.5 });
  });
});

describe('Dilution', () => {
  test('Mode B: 2 mg at 50 μg/mL → 40 mL', () => {
    expect(v(dilutionFinalVolume(2, 'mg', { value: 50, unit: 'μg/mL' }))).toBeCloseTo(40, 10);
  });
  test('Mode C: stock 500 μg/mL → 100 μg/mL, 10 mL final → 2 mL stock + 8 mL diluent', () => {
    const r = v(dilutionFromStock({ value: 500, unit: 'μg/mL' }, { value: 100, unit: 'μg/mL' }, 10));
    expect(r.stockMl).toBeCloseTo(2, 10);
    expect(r.diluentMl).toBeCloseTo(8, 10);
  });
  test('Mode C: mixed units (5 mg/mL → 2 mg/mL, 10 mL) → 4 mL + 6 mL', () => {
    const r = v(dilutionFromStock({ value: 5, unit: 'mg/mL' }, { value: 2000, unit: 'μg/mL' }, 10));
    expect(r.stockMl).toBeCloseTo(4, 10);
    expect(r.diluentMl).toBeCloseTo(6, 10);
  });
  test('target above stock is rejected', () => {
    expect(dilutionFromStock({ value: 1, unit: 'mg/mL' }, { value: 2, unit: 'mg/mL' }, 10).ok).toBe(false);
  });
});

describe('Bolus', () => {
  test('from volume', () => {
    const r = v(bolusFromVolume({ volumeMl: 2, conc: { value: 10, unit: 'mg/mL' }, weightKg: 40 }));
    expect(r.ug).toBe(20_000);
    expect(r.ugPerKg).toBe(500);
  });
});

describe('Infusion engine', () => {
  const conc = { value: 10, unit: 'mg/mL' as const };
  test('time-based: recomputing at any later time gives the same result', () => {
    const evs = [ev({ type: 'start', t: T0, rateMlHr: 12, conc })];
    expect(summarizeDrug(evs, 'd', T0 + 60 * MIN).infusedMl).toBeCloseTo(12, 10);
    expect(summarizeDrug(evs, 'd', T0 + 30 * MIN).infusedMl).toBeCloseTo(6, 10);
  });
  test('stop keeps totals and stop time', () => {
    const s = summarizeDrug([ev({ type: 'start', t: T0, rateMlHr: 12, conc }), ev({ type: 'stop', t: T0 + 30 * MIN })], 'd', T0 + 90 * MIN);
    expect(s.status).toBe('stopped');
    expect(s.stoppedAt).toBe(T0 + 30 * MIN);
    expect(s.infusedMl).toBeCloseTo(6, 10);
  });
  test('rate change while paused applies on resume, nothing infused while paused', () => {
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 12, conc }), ev({ type: 'pause', t: T0 + 10 * MIN }),
      ev({ type: 'rate', t: T0 + 15 * MIN, rateMlHr: 24 }), ev({ type: 'resume', t: T0 + 20 * MIN }),
    ], 'd', T0 + 30 * MIN);
    expect(s.infusedMl).toBeCloseTo(2 + 4, 10);
  });
  test('syringe replacement with new concentration keeps earlier dose', () => {
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 6, conc, syringe: { capacityMl: 50, fillMl: 20, primingMl: 1 } }),
      ev({ type: 'syringe', t: T0 + 60 * MIN, conc: { value: 20, unit: 'mg/mL' }, syringe: { capacityMl: 50, fillMl: 50, primingMl: 0 } }),
    ], 'd', T0 + 120 * MIN);
    expect(s.infusionUg).toBeCloseTo(6 * 10_000 + 6 * 20_000, 6);
    expect(s.syringe!.count).toBe(2);
    expect(s.syringe!.remainingMl).toBeCloseTo(44, 10);
  });
  test('priming and bolus from syringe reduce remaining volume', () => {
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 0, conc, syringe: { capacityMl: 50, fillMl: 50, primingMl: 2 } }),
      ev({ type: 'bolus', t: T0 + MIN, bolusMl: 3, bolusFromSyringe: true }),
    ], 'd', T0 + 10 * MIN);
    expect(s.syringe!.remainingMl).toBeCloseTo(45, 10);
    expect(s.syringe!.minutesToEmpty).toBeNull(); // rate 0 → no finite empty time
  });
  test('paused infusion shows no finite empty time', () => {
    const s = summarizeDrug([
      ev({ type: 'start', t: T0, rateMlHr: 10, conc, syringe: { capacityMl: 50, fillMl: 50, primingMl: 0 } }), ev({ type: 'pause', t: T0 + MIN }),
    ], 'd', T0 + 10 * MIN);
    expect(s.syringe!.minutesToEmpty).toBeNull();
  });
  test('edit keeps revision history; void removes from totals', () => {
    const b = ev({ type: 'bolus', t: T0 + MIN, bolusMl: 2 });
    let evs = [ev({ type: 'start', t: T0, rateMlHr: 0, conc }), b];
    evs = editEvent(evs, b.id, { bolusMl: 3 }, T0 + 2 * MIN, '更正體積');
    const edited = evs.find(e => e.id === b.id)!;
    expect(edited.bolusMl).toBe(3);
    expect(edited.revisions![0].previous.bolusMl).toBe(2);
    expect(summarizeDrug(evs, 'd', T0 + 5 * MIN).bolusUg).toBe(30_000);
    evs = voidEvent(evs, b.id, T0 + 3 * MIN);
    expect(summarizeDrug(evs, 'd', T0 + 5 * MIN).bolusUg).toBe(0);
    expect(evs.find(e => e.id === b.id)!.revisions).toHaveLength(2);
  });
  test('editing an event time (backfill) recomputes correctly', () => {
    const start = ev({ type: 'start', t: T0 + 10 * MIN, rateMlHr: 12, conc });
    const evs = editEvent([start], start.id, { t: T0 }, T0 + 20 * MIN, '補登');
    expect(summarizeDrug(evs, 'd', T0 + 30 * MIN).infusedMl).toBeCloseTo(6, 10);
  });
  test('duplicate tap detection', () => {
    const b = ev({ type: 'bolus', t: T0, bolusMl: 2, recordedAt: T0 });
    expect(isLikelyDuplicate([b], { ...b, recordedAt: T0 + 800 })).toBe(true);
    expect(isLikelyDuplicate([b], { ...b, recordedAt: T0 + 10_000 })).toBe(false);
    expect(isLikelyDuplicate([b], { ...b, bolusMl: 3, recordedAt: T0 + 800 })).toBe(false);
  });
  test('device clock warnings', () => {
    expect(clockWarnings([], T0, T0 + 5 * MIN)).toHaveLength(1);
    expect(clockWarnings([ev({ type: 'start', t: T0 + 10 * MIN })], T0, null)).toHaveLength(1);
    expect(clockWarnings([], T0, T0 - MIN)).toHaveLength(0);
  });
  test('events after "now" are not counted', () => {
    const s = summarizeDrug([ev({ type: 'start', t: T0, rateMlHr: 12, conc }), ev({ type: 'bolus', t: T0 + 50 * MIN, bolusMl: 5 })], 'd', T0 + 30 * MIN);
    expect(s.bolusUg).toBe(0);
  });
  test('each drug is computed independently', () => {
    const evs = [ev({ type: 'start', t: T0, rateMlHr: 12, conc, drugId: 'a' }), ev({ type: 'start', t: T0, rateMlHr: 6, conc, drugId: 'b' })];
    expect(summarizeDrug(evs, 'a', T0 + 60 * MIN).infusedMl).toBeCloseTo(12, 10);
    expect(summarizeDrug(evs, 'b', T0 + 60 * MIN).infusedMl).toBeCloseTo(6, 10);
  });
});

describe('Anthropometrics and emergence reference', () => {
  test('BMI / IBW / LBW', () => {
    expect(v(bmi(70, 175))).toBeCloseTo(22.857, 3);
    expect(v(ibwDevine('male', 175))).toBeCloseTo(70.465, 2);
    expect(v(ibwDevine('female', 160))).toBeCloseTo(52.38, 2);
    expect(v(lbwJanmahasatian('male', 70, 175))).toBeGreaterThan(50);
    expect(bmi(70, 0).ok).toBe(false);
  });
  test('alfentanil stop table lookup', () => {
    expect(alfentanilStopRow(90)!.stopBeforeEndMin).toEqual([20, 30]);
    expect(alfentanilStopRow(200)).toBeNull(); // 3–4 h gap → individual assessment
    expect(alfentanilStopRow(300)!.stopBeforeEndMin).toEqual([40, 60]);
  });
});
