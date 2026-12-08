/** Calculator definitions shared by every screen: names, units, concentrations, colours. */
import type { ConcUnit, DoseRateUnit, MassUnit, PerKgDoseUnit } from '../engine/units';

export type CalcDrugId = 'propofol' | 'remimazolam' | 'alfentanil' | 'remifentanil';
export type DrugClass = 'hypnotic' | 'analgesic';

export interface CalcDrug {
  id: CalcDrugId;
  name: string;
  brand: string;
  cls: DrugClass;
  /** in-app identification colour only — never a substitute for syringe labels */
  color: string;
  mass: MassUnit;
  concUnit: ConcUnit;
  concOptions: number[];
  defaultConc: number;
  rateUnits: DoseRateUnit[];
  bolusUnit: PerKgDoseUnit;
  vialMg?: number;
}

export const CALC_DRUGS: Record<CalcDrugId, CalcDrug> = {
  propofol: {
    id: 'propofol', name: 'Propofol', brand: 'Diprivan', cls: 'hypnotic', color: '#3b82f6', mass: 'mg', concUnit: 'mg/mL',
    concOptions: [10, 20], defaultConc: 10, rateUnits: ['μg/kg/min', 'mg/kg/hr', 'mg/min', 'mg/hr'], bolusUnit: 'mg/kg',
  },
  remimazolam: {
    id: 'remimazolam', name: 'Byfavo', brand: 'Remimazolam', cls: 'hypnotic', color: '#a855f7', mass: 'mg', concUnit: 'mg/mL',
    concOptions: [1, 2], defaultConc: 2, rateUnits: ['mg/kg/hr', 'mg/min', 'mg/hr'], bolusUnit: 'mg/kg', vialMg: 20,
  },
  alfentanil: {
    id: 'alfentanil', name: 'Alfentanil', brand: 'Rapifen', cls: 'analgesic', color: '#f97316', mass: 'μg', concUnit: 'μg/mL',
    concOptions: [50, 100, 250, 500], defaultConc: 100, rateUnits: ['μg/kg/min', 'μg/kg/hr', 'μg/min', 'μg/hr'], bolusUnit: 'μg/kg',
  },
  remifentanil: {
    id: 'remifentanil', name: 'Remifentanil', brand: 'Ultiva', cls: 'analgesic', color: '#14b8a6', mass: 'μg', concUnit: 'μg/mL',
    concOptions: [10, 20, 25, 40, 50, 100], defaultConc: 10, rateUnits: ['μg/kg/min', 'μg/kg/hr', 'μg/min', 'μg/hr'], bolusUnit: 'μg/kg',
  },
};

export const DRUG_ORDER: CalcDrugId[] = ['propofol', 'remimazolam', 'alfentanil', 'remifentanil'];

export interface Combo {
  id: string;
  drugs: CalcDrugId[];
  pros: string;
  cautions: string;
  triple?: boolean;
}

export const COMBOS: Combo[] = [
  { id: 'P', drugs: ['propofol'], pros: '單一催眠藥', cautions: '沒有止痛作用' },
  { id: 'B', drugs: ['remimazolam'], pros: '單一催眠藥', cautions: '沒有止痛作用' },
  { id: 'PA', drugs: ['propofol', 'alfentanil'], pros: '短時間手術方便，具一定殘餘止痛', cautions: '低血壓、呼吸抑制、Alfentanil 累積' },
  { id: 'PR', drugs: ['propofol', 'remifentanil'], pros: '經典 TIVA，容易因應手術刺激調整', cautions: 'Apnea、bradycardia、術後止痛銜接' },
  { id: 'BA', drugs: ['remimazolam', 'alfentanil'], pros: '短時間處置，血流動力通常較穩定', cautions: '殘餘 opioid 呼吸抑制' },
  { id: 'BR', drugs: ['remimazolam', 'remifentanil'], pros: '血流動力較穩定，兩者均可快速消退', cautions: '呼吸抑制、甦醒個體差異' },
  { id: 'PBA', drugs: ['propofol', 'remimazolam', 'alfentanil'], pros: '理論上可減少 Propofol 需求', cautions: '三藥協同抑制呼吸，缺乏標準化劑量', triple: true },
  { id: 'PBR', drugs: ['propofol', 'remimazolam', 'remifentanil'], pros: '可減少 Propofol 用量，已有部分研究', cautions: '需同時評估催眠深度與止痛，避免過度給藥', triple: true },
];

export const TRIPLE_WARNING =
  '三藥併用：兩種催眠藥協同加深催眠與呼吸抑制，目前沒有通用的標準劑量。以一個主要催眠藥為主，另一個低劑量輔助；不得任意將三種藥物各訂為常規劑量的一半。';

export const comboById = (id: string) => COMBOS.find(c => c.id === id);
