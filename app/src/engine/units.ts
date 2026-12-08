/**
 * Strict unit system.
 *
 * Every drug amount is converted to micrograms (μg) internally and every
 * concentration to μg/mL. Converting at the edges only is what prevents
 * 1,000-fold mg/μg errors.
 *
 * Note: these are concentrations of a prepared solution (mg/mL, μg/mL).
 * TCI plasma / effect-site targets (μg/mL for propofol, ng/mL for opioids)
 * are a different quantity and are never accepted by these functions.
 */

export type MassUnit = 'mg' | 'μg';
export type ConcUnit = 'mg/mL' | 'μg/mL';
export type DoseRateUnit =
  | 'μg/kg/min'
  | 'μg/kg/hr'
  | 'mg/kg/hr'
  | 'μg/min'
  | 'μg/hr'
  | 'mg/min'
  | 'mg/hr';
export type PerKgDoseUnit = 'mg/kg' | 'μg/kg';

export interface Conc {
  value: number;
  unit: ConcUnit;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

export const UG_PER: Record<MassUnit, number> = { mg: 1000, 'μg': 1 };

interface RateDef {
  mass: MassUnit;
  perKg: boolean;
  minutesPerUnitTime: number; // 1 for /min, 60 for /hr
}

export const DOSE_RATE: Record<DoseRateUnit, RateDef> = {
  'μg/kg/min': { mass: 'μg', perKg: true, minutesPerUnitTime: 1 },
  'μg/kg/hr': { mass: 'μg', perKg: true, minutesPerUnitTime: 60 },
  'mg/kg/hr': { mass: 'mg', perKg: true, minutesPerUnitTime: 60 },
  'μg/min': { mass: 'μg', perKg: false, minutesPerUnitTime: 1 },
  'μg/hr': { mass: 'μg', perKg: false, minutesPerUnitTime: 60 },
  'mg/min': { mass: 'mg', perKg: false, minutesPerUnitTime: 1 },
  'mg/hr': { mass: 'mg', perKg: false, minutesPerUnitTime: 60 },
};

export const isFiniteNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const isPositive = (x: unknown): x is number => isFiniteNum(x) && x > 0;
export const isNonNegative = (x: unknown): x is number => isFiniteNum(x) && x >= 0;

/** Text-field parsing that keeps "blank" and "0" apart. */
export type Parsed = { kind: 'empty' } | { kind: 'invalid' } | { kind: 'value'; value: number };
export function parseNumber(text: string | null | undefined): Parsed {
  const s = (text ?? '').trim().replace(/,/g, '');
  if (s === '') return { kind: 'empty' };
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return { kind: 'invalid' };
  const v = Number(s);
  return Number.isFinite(v) ? { kind: 'value', value: v } : { kind: 'invalid' };
}

export function validateWeight(w: unknown): Result<number> {
  if (!isFiniteNum(w)) return fail('請輸入給藥計算體重');
  if (w <= 0) return fail('體重必須大於 0');
  if (w > 400) return fail('體重超出可接受範圍（> 400 kg）');
  return ok(w);
}

export function concToUgPerMl(c: Conc): Result<number> {
  if (!c || !isFiniteNum(c.value)) return fail('請輸入藥液濃度');
  if (c.value <= 0) return fail('濃度必須大於 0');
  const unit = c.unit === 'mg/mL' ? 'mg' : c.unit === 'μg/mL' ? 'μg' : null;
  if (!unit) return fail('未知的濃度單位');
  return ok(c.value * UG_PER[unit]);
}

/** Dose rate in any unit → μg/hr. Weight is required for per-kg units. */
export function doseRateToUgPerHr(value: number, unit: DoseRateUnit, weightKg?: number | null): Result<number> {
  const def = DOSE_RATE[unit];
  if (!def) return fail('未知的劑量單位');
  if (!isFiniteNum(value)) return fail('請輸入劑量');
  if (value < 0) return fail('劑量不可為負數');
  let w = 1;
  if (def.perKg) {
    const vw = validateWeight(weightKg);
    if (!vw.ok) return vw;
    w = vw.value;
  }
  return ok((value * UG_PER[def.mass] * w * 60) / def.minutesPerUnitTime);
}

/** μg/hr → dose rate in the requested unit. */
export function ugPerHrToDoseRate(ugPerHr: number, unit: DoseRateUnit, weightKg?: number | null): Result<number> {
  const def = DOSE_RATE[unit];
  if (!def) return fail('未知的劑量單位');
  if (!isFiniteNum(ugPerHr) || ugPerHr < 0) return fail('無效的給藥速率');
  let w = 1;
  if (def.perKg) {
    const vw = validateWeight(weightKg);
    if (!vw.ok) return vw;
    w = vw.value;
  }
  return ok((ugPerHr * def.minutesPerUnitTime) / (60 * UG_PER[def.mass] * w));
}

export function perKgToUg(value: number, unit: PerKgDoseUnit, weightKg: number): Result<number> {
  if (!isFiniteNum(value) || value < 0) return fail('劑量不可為負數或空白');
  const vw = validateWeight(weightKg);
  if (!vw.ok) return vw;
  return ok(value * UG_PER[unit === 'mg/kg' ? 'mg' : 'μg'] * vw.value);
}

export function massToUg(value: number, unit: MassUnit): Result<number> {
  if (!isFiniteNum(value) || value < 0) return fail('藥量不可為負數或空白');
  return ok(value * UG_PER[unit]);
}

/** Pick a readable unit for an amount stored in μg. */
export function formatMass(ug: number, preferred: MassUnit = 'μg', digits = 2): string {
  if (!isFiniteNum(ug)) return '—';
  if (preferred === 'mg' || Math.abs(ug) >= 1000) return `${round(ug / 1000, digits)} mg`;
  return `${round(ug, digits)} μg`;
}

export function round(x: number, digits = 2): string {
  if (!isFiniteNum(x)) return '—';
  const f = 10 ** digits;
  const v = Math.round((x + Number.EPSILON) * f) / f;
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}
