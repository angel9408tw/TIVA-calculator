import { Result, fail, isFiniteNum, ok } from './units';

export type Sex = 'male' | 'female';

/** The formulas are shown in the UI next to each value. Dosing weight is always chosen by the physician. */
export const FORMULAS = {
  bmi: 'BMI = 體重(kg) ÷ 身高(m)²',
  ibw: 'IBW（Devine 1974）：男 50 + 0.9055 ×（身高cm − 152.4）；女 45.5 + 0.9055 ×（身高cm − 152.4）',
  lbw: 'LBW（Janmahasatian 2005）：男 9270 × TBW ÷（6680 + 216 × BMI）；女 9270 × TBW ÷（8780 + 244 × BMI）',
};

function check(weightKg: number, heightCm: number): Result<null> {
  if (!isFiniteNum(weightKg) || weightKg <= 0) return fail('請輸入有效體重');
  if (!isFiniteNum(heightCm) || heightCm < 50 || heightCm > 250) return fail('請輸入有效身高（50–250 cm）');
  return ok(null);
}

export function bmi(weightKg: number, heightCm: number): Result<number> {
  const c = check(weightKg, heightCm);
  if (!c.ok) return c;
  const m = heightCm / 100;
  return ok(weightKg / (m * m));
}

export function ibwDevine(sex: Sex, heightCm: number): Result<number> {
  if (!isFiniteNum(heightCm) || heightCm < 50 || heightCm > 250) return fail('請輸入有效身高（50–250 cm）');
  const v = (sex === 'male' ? 50 : 45.5) + 0.9055 * (heightCm - 152.4);
  if (v <= 0) return fail('身高過低，Devine 公式不適用');
  return ok(v);
}

export function lbwJanmahasatian(sex: Sex, weightKg: number, heightCm: number): Result<number> {
  const b = bmi(weightKg, heightCm);
  if (!b.ok) return b;
  const v = sex === 'male' ? (9270 * weightKg) / (6680 + 216 * b.value) : (9270 * weightKg) / (8780 + 244 * b.value);
  return ok(v);
}
