import {
  Conc,
  DoseRateUnit,
  MassUnit,
  PerKgDoseUnit,
  Result,
  concToUgPerMl,
  doseRateToUgPerHr,
  fail,
  isFiniteNum,
  massToUg,
  ok,
  perKgToUg,
  ugPerHrToDoseRate,
  validateWeight,
} from './units';

/* ---------- Infusion: dose ⇄ mL/hr ---------- */

export function rateFromDose(p: { dose: number; unit: DoseRateUnit; weightKg?: number | null; conc: Conc }): Result<number> {
  const c = concToUgPerMl(p.conc);
  if (!c.ok) return c;
  const a = doseRateToUgPerHr(p.dose, p.unit, p.weightKg);
  if (!a.ok) return a;
  return ok(a.value / c.value);
}

export function doseFromRate(p: { rateMlHr: number; unit: DoseRateUnit; weightKg?: number | null; conc: Conc }): Result<number> {
  if (!isFiniteNum(p.rateMlHr)) return fail('請輸入 pump 速率');
  if (p.rateMlHr < 0) return fail('速率不可為負數');
  const c = concToUgPerMl(p.conc);
  if (!c.ok) return c;
  return ugPerHrToDoseRate(p.rateMlHr * c.value, p.unit, p.weightKg);
}

export interface InfusionOutputs {
  rateMlHr: number;
  ugPerHr: number;
  ugPerMin: number;
  /** null when no valid weight is available */
  ugPerKgPerMin: number | null;
}

export function infusionOutputs(rateMlHr: number, conc: Conc, weightKg?: number | null): Result<InfusionOutputs> {
  if (!isFiniteNum(rateMlHr) || rateMlHr < 0) return fail('無效的 pump 速率');
  const c = concToUgPerMl(conc);
  if (!c.ok) return c;
  const ugPerHr = rateMlHr * c.value;
  const w = validateWeight(weightKg);
  return ok({ rateMlHr, ugPerHr, ugPerMin: ugPerHr / 60, ugPerKgPerMin: w.ok ? ugPerHr / 60 / w.value : null });
}

/** Volume already infused → total amount (and per kg when weight is valid). */
export function doseFromVolume(volumeMl: number, conc: Conc, weightKg?: number | null): Result<{ ug: number; ugPerKg: number | null }> {
  if (!isFiniteNum(volumeMl) || volumeMl < 0) return fail('體積不可為負數或空白');
  const c = concToUgPerMl(conc);
  if (!c.ok) return c;
  const ug = volumeMl * c.value;
  const w = validateWeight(weightKg);
  return ok({ ug, ugPerKg: w.ok ? ug / w.value : null });
}

/* ---------- Bolus ---------- */

export interface BolusResult {
  ug: number;
  volumeMl: number;
  ugPerKg: number | null;
}

export function bolusFromPerKg(p: { dose: number; unit: PerKgDoseUnit; weightKg: number; conc: Conc }): Result<BolusResult> {
  const c = concToUgPerMl(p.conc);
  if (!c.ok) return c;
  const a = perKgToUg(p.dose, p.unit, p.weightKg);
  if (!a.ok) return a;
  return ok({ ug: a.value, volumeMl: a.value / c.value, ugPerKg: a.value / p.weightKg });
}

export function bolusFromAmount(p: { amount: number; unit: MassUnit; conc: Conc; weightKg?: number | null }): Result<BolusResult> {
  const c = concToUgPerMl(p.conc);
  if (!c.ok) return c;
  const a = massToUg(p.amount, p.unit);
  if (!a.ok) return a;
  const w = validateWeight(p.weightKg);
  return ok({ ug: a.value, volumeMl: a.value / c.value, ugPerKg: w.ok ? a.value / w.value : null });
}

export function bolusFromVolume(p: { volumeMl: number; conc: Conc; weightKg?: number | null }): Result<BolusResult> {
  const r = doseFromVolume(p.volumeMl, p.conc, p.weightKg);
  if (!r.ok) return r;
  return ok({ ug: r.value.ug, volumeMl: p.volumeMl, ugPerKg: r.value.ugPerKg });
}

/* ---------- Dilution ---------- */

/** Mode A: amount + final volume → concentration (μg/mL). */
export function dilutionFinalConc(amount: number, unit: MassUnit, finalVolumeMl: number): Result<number> {
  const a = massToUg(amount, unit);
  if (!a.ok) return a;
  if (a.value <= 0) return fail('藥量必須大於 0');
  if (!isFiniteNum(finalVolumeMl) || finalVolumeMl <= 0) return fail('最終體積必須大於 0');
  return ok(a.value / finalVolumeMl);
}

/** Mode B: amount + target concentration → final volume (mL). */
export function dilutionFinalVolume(amount: number, unit: MassUnit, target: Conc): Result<number> {
  const a = massToUg(amount, unit);
  if (!a.ok) return a;
  if (a.value <= 0) return fail('藥量必須大於 0');
  const c = concToUgPerMl(target);
  if (!c.ok) return c;
  return ok(a.value / c.value);
}

/** Mode C: stock + target concentration + final volume → stock volume and diluent volume. */
export function dilutionFromStock(stock: Conc, target: Conc, finalVolumeMl: number): Result<{ stockMl: number; diluentMl: number; amountUg: number }> {
  const s = concToUgPerMl(stock);
  if (!s.ok) return s;
  const t = concToUgPerMl(target);
  if (!t.ok) return t;
  if (!isFiniteNum(finalVolumeMl) || finalVolumeMl <= 0) return fail('最終體積必須大於 0');
  if (t.value > s.value) return fail('目標濃度不可高於原液濃度');
  const amountUg = t.value * finalVolumeMl;
  const stockMl = amountUg / s.value;
  return ok({ stockMl, diluentMl: finalVolumeMl - stockMl, amountUg });
}

/* ---------- Vials ---------- */

export function vialsPerHour(ugPerHr: number, vialAmountUg: number): Result<number> {
  if (!isFiniteNum(ugPerHr) || ugPerHr < 0) return fail('無效的給藥速率');
  if (!isFiniteNum(vialAmountUg) || vialAmountUg <= 0) return fail('藥瓶規格必須大於 0');
  return ok(ugPerHr / vialAmountUg);
}
