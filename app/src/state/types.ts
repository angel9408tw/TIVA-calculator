import type { CalcDrugId } from '../data/drugs';
import type { InfusionEvent } from '../engine/infusion';
import type { DoseRateUnit } from '../engine/units';
import type { Sex } from '../engine/anthropometrics';

export type ModeKey = 'IVG' | 'GM' | 'GE';
export type Airway = 'natural' | 'nasal' | 'mask' | 'sga' | 'ett';
export type Ventilation = 'spontaneous' | 'assisted' | 'controlled';
export type Depth = 'moderate' | 'deep' | 'general';
export type Stimulation = 'low' | 'moderate' | 'high';
export type WeightKind = 'TBW' | 'IBW' | 'LBW' | 'custom';

export const AIRWAY_LABEL: Record<Airway, string> = { natural: 'Natural airway', nasal: 'Nasal cannula', mask: 'Face mask', sga: 'LMA／SGA', ett: 'ETT' };
export const VENT_LABEL: Record<Ventilation, string> = { spontaneous: 'Spontaneous', assisted: 'Assisted', controlled: 'Controlled' };
export const DEPTH_LABEL: Record<Depth, string> = { moderate: 'Moderate sedation', deep: 'Deep sedation', general: 'General anesthesia' };
export const STIM_LABEL: Record<Stimulation, string> = { low: 'Low', moderate: 'Moderate', high: 'High' };

export const RISKS = [
  ['elderly', '高齡'], ['osa', 'OSA'], ['obesity', 'Obesity'], ['hepatic', 'Hepatic impairment'], ['renal', 'Renal impairment'],
  ['hf', 'Heart failure'], ['unstable', 'Hemodynamic instability'], ['opioidTol', 'Opioid tolerance'], ['otherSedatives', '合併其他鎮靜藥物'], ['cyp3a4', 'CYP3A4 inhibitors'],
] as const;
export type RiskKey = (typeof RISKS)[number][0];

export interface CaseDrugSetup {
  conc: number;
  unit: DoseRateUnit;
  /** dose the physician typed or picked; never auto-applied from references */
  dose: number | null;
  confirmed: boolean;
}

export interface StopPlan {
  taperAt: number | null;
  stopAt: number | null;
  confirmedAt: number | null;
  ackAt: number | null;
  snoozeUntil: number | null;
  /** expected end time the plan was confirmed against; a later change asks for re-confirmation */
  basedOnEnd: number | null;
  cancelled?: boolean;
}

export type CheckState = 'yes' | 'no' | 'na';

export interface CaseData {
  id: string;
  status: 'draft' | 'active' | 'ended';
  createdAt: number;
  updatedAt: number;
  mode: ModeKey | null;
  airway: Airway | null;
  ventilation: Ventilation | null;
  depth: Depth | null;
  profile: {
    age: number | null;
    sex: Sex | null;
    weightKg: number | null;
    heightCm: number | null;
    asa: string | null;
    expectedDurationMin: number | null;
    expectedEndAt: number | null;
    expectedExtubationAt: number | null;
    stimulation: Stimulation | null;
    risks: RiskKey[];
  };
  dosingWeight: { kind: WeightKind; kg: number | null; confirmed: boolean };
  comboId: string | null;
  drugs: Partial<Record<CalcDrugId, CaseDrugSetup>>;
  anesthesiaStartAt: number | null;
  plan: Partial<Record<CalcDrugId, StopPlan>>;
  recovery: { checks: Record<string, CheckState>; endAt: number | null; awakeAt: number | null; extubatedAt: number | null; leftOrAt: number | null };
  notes: string;
  lastSeenAt: number | null;
  fromFavorite?: string | null;
}

export interface SavedCase {
  data: CaseData;
  events: InfusionEvent[];
  savedAt: number;
}

export interface Settings {
  modes: Record<ModeKey, { name: string; desc: string }>;
  defaultConc: Record<CalcDrugId, number>;
  quickWeights: number[];
  decimals: number;
  vialMg: number;
  syringeMl: number;
  remindMl: number[];
  remindMin: number[];
  theme: 'dark' | 'light';
  keepHistory: boolean;
  watchNotifications: boolean;
}

export interface Favorite {
  id: string;
  name: string;
  sort: number;
  mode: ModeKey | null;
  depth: Depth | null;
  comboId: string;
  drugs: Partial<Record<CalcDrugId, { conc: number; unit: DoseRateUnit; dose: number | null }>>;
  dilution: string;
  stopPlan: string;
  scenario: string;
  notes: string;
}

export const DEFAULT_SETTINGS: Settings = {
  modes: {
    IVG: { name: 'IVG', desc: '靜脈全身麻醉，主要考量保留自主呼吸' },
    GM: { name: 'GM', desc: 'General Mask anesthesia，可選擇實際氣道方式' },
    GE: { name: 'GE', desc: 'General Endotracheal anesthesia，氣管內管全身麻醉' },
  },
  defaultConc: { propofol: 10, remimazolam: 2, alfentanil: 100, remifentanil: 10 },
  quickWeights: [40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100],
  decimals: 2,
  vialMg: 20,
  syringeMl: 50,
  remindMl: [10, 5],
  remindMin: [15, 5],
  theme: 'dark',
  keepHistory: false,
  watchNotifications: false,
};

export function newCase(id: string, now: number): CaseData {
  return {
    id, status: 'draft', createdAt: now, updatedAt: now, mode: null, airway: null, ventilation: null, depth: null,
    profile: { age: null, sex: null, weightKg: null, heightCm: null, asa: null, expectedDurationMin: null, expectedEndAt: null, expectedExtubationAt: null, stimulation: null, risks: [] },
    dosingWeight: { kind: 'TBW', kg: null, confirmed: false },
    comboId: null, drugs: {}, anesthesiaStartAt: null, plan: {},
    recovery: { checks: {}, endAt: null, awakeAt: null, extubatedAt: null, leftOrAt: null },
    notes: '', lastSeenAt: now,
  };
}

/** Reference context comes from the chosen depth, never from the IVG/GM/GE name. */
export const refContext = (d: Depth | null): 'ga' | 'sedation' | null => (d == null ? null : d === 'general' ? 'ga' : 'sedation');
