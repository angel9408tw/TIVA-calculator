/**
 * Drug Library monographs. Maintained separately from the calculator definitions.
 * Text marked 待補 has no reviewed source yet. Everything is Pending Clinical Review.
 */
import ref from './drug-reference.json';
import type { DoseRateUnit, MassUnit, PerKgDoseUnit } from '../engine/units';

export type Evidence = 'label' | 'guideline' | 'textbook' | 'study' | 'practice' | 'insufficient';
export type RefContext = 'ga' | 'sedation' | 'any';
export type RefKind = 'induction' | 'maintenance' | 'bolus' | 'note' | 'tci';

export interface RefItem {
  id: string;
  drug: string;
  context: RefContext;
  combos: string[] | null;
  kind: RefKind;
  text: string;
  perKg?: { lo: number; hi: number; unit: PerKgDoseUnit };
  rate?: { lo: number; hi: number; start?: number; unit: DoseRateUnit };
  amount?: { lo: number; hi: number; unit: MassUnit };
  evidence: Evidence;
  source: string;
  url: string | null;
  population: string;
  updated: string;
  status: 'pending-review' | 'reviewed';
}

export const REF_ITEMS = ref.items as RefItem[];
export const EVIDENCE_LABEL = ref.evidenceLabels as Record<Evidence, string>;
export const STOP_TEXT = ref.stop as Record<string, { ga: string; sedation: string }>;
export const REF_VERSION = ref.version;

export function referenceFor(drug: string, context: 'ga' | 'sedation', comboId: string): RefItem[] {
  return REF_ITEMS.filter(i => i.drug === drug && (i.context === 'any' || i.context === context) && (i.combos == null || i.combos.includes(comboId)));
}

export interface Monograph {
  id: string;
  name: string;
  sub: string;
  rows: [string, string][];
  sources: string[];
}

const P = '待補（Pending Clinical Review）';

export const LIBRARY: Monograph[] = [
  {
    id: 'propofol', name: 'Propofol', sub: 'Diprivan · 催眠藥',
    rows: [
      ['藥物分類', '靜脈催眠藥（alkylphenol）'],
      ['作用機轉', 'GABA-A receptor 正向調節'],
      ['適應症', '全身麻醉誘導與維持、鎮靜'],
      ['劑量', '全麻誘導 1.5–2.5 mg/kg；全麻維持 100–200 μg/kg/min；MAC 鎮靜維持 25–75 μg/kg/min'],
      ['配製方式', '1% = 10 mg/mL；2% = 20 mg/mL'],
      ['藥物動力學', `TCI model：Marsh、Schnider、Eleveld。起效、CSHT 數值：${P}`],
      ['交互作用', '與 opioid、benzodiazepine 協同加深催眠、呼吸抑制及低血壓'],
      ['特殊族群', `高齡、血流動力不穩定者減量：${P}`],
      ['副作用', '低血壓、呼吸抑制、注射痛'],
      ['停藥考量', STOP_TEXT.propofol.ga],
      ['逆轉方式', '無特異性拮抗劑'],
    ],
    sources: ["Miller's Anesthesia 10E", 'FDA Diprivan label', 'BJA TIVA guideline'],
  },
  {
    id: 'remimazolam', name: 'Byfavo', sub: 'Remimazolam · 催眠藥（benzodiazepine）',
    rows: [
      ['藥物分類', '超短效 benzodiazepine'],
      ['作用機轉', 'GABA-A receptor benzodiazepine site'],
      ['適應症', '醫療處置鎮靜、全身麻醉（台灣仿單）'],
      ['劑量', '全麻：誘導 6 mg/min（最高 12），維持起始 1 mg/min（0.1–2.5 mg/min），追加 6 mg；鎮靜：2.5–5 mg，追加 1.25–2.5 mg'],
      ['配製方式', '20 mg/瓶。鎮靜：加 8.2 mL N/S → 2.5 mg/mL。全麻：先加 4.1 mL N/S → 5 mg/mL（溶解後體積不等於加入的溶劑體積），再取 4 mL ＋ N/S 6 mL → 2 mg/mL，或 4 mL ＋ N/S 16 mL → 1 mg/mL'],
      ['相容性', "與 Lactated Ringer's、Acetated Ringer's 不相容"],
      ['藥物動力學', `由組織 esterase 代謝。起效、CSHT 數值：${P}`],
      ['交互作用', '與 Propofol、opioid 合用加強中樞神經與呼吸抑制'],
      ['特殊族群', P],
      ['副作用', '呼吸抑制、低血壓'],
      ['停藥考量', STOP_TEXT.remimazolam.ga],
      ['逆轉方式', 'Flumazenil（有再鎮靜風險；不逆轉 Propofol 或 opioid）'],
      ['BIS 判讀', 'EEG 特徵與 Propofol 不完全相同，BIS 應搭配原始 EEG 與臨床反應判讀'],
    ],
    sources: ['台灣 Byfavo 仿單（2026-01-23）'],
  },
  {
    id: 'alfentanil', name: 'Alfentanil', sub: 'Rapifen · opioid',
    rows: [
      ['藥物分類', 'μ-opioid receptor agonist'],
      ['作用機轉', 'μ-opioid receptor 作用'],
      ['劑量', '全麻誘導 10–30 μg/kg；維持 0.5–2 μg/kg/min；追加 5–10 μg/kg；MAC 3–8 μg/kg、0.25–1 μg/kg/min'],
      ['配製方式', '原液 500 μg/mL'],
      ['藥物動力學', 'pKa 6.5（生理 pH 約 90% 非離子化），蛋白結合約 92%，peak effect 約 90 秒；CSHT（4 小時）約 58.2 分鐘；TCI model：Maitre'],
      ['代謝', '肝臟 CYP3A4／CYP3A5，代謝物幾乎無 opioid 活性'],
      ['交互作用', 'CYP3A4 抑制劑（clarithromycin、azole antifungals）可能延長藥效'],
      ['特殊族群', '高齡降低目標並緩慢滴定；肝硬化清除率下降；Maitre model 對極端肥胖預測有限'],
      ['副作用', '呼吸抑制、心搏過慢、低血壓、胸壁僵硬、PONV'],
      ['停藥考量', STOP_TEXT.alfentanil.ga],
      ['逆轉方式', 'Naloxone'],
    ],
    sources: ["Miller's Anesthesia 10E Ch 22–23", 'FDA Alfenta label', 'BJA TIVA guideline Table 3–4'],
  },
  {
    id: 'remifentanil', name: 'Remifentanil', sub: 'Ultiva · opioid',
    rows: [
      ['藥物分類', 'μ-opioid receptor agonist'],
      ['劑量', 'Propofol 合併全麻維持常用 0.1–0.25 μg/kg/min；MAC 0.05 μg/kg/min 起始'],
      ['配製方式', 'FDA 仿單成人全麻手動輸注建議 50 μg/mL；常見：1 mg/50 mL = 20、1 mg/40 mL = 25、2 mg/50 mL = 40、2 mg/40 mL = 50、5 mg/50 mL = 100 μg/mL；1 mg/100 mL = 10 μg/mL'],
      ['藥物動力學', '血液與組織非特異性 esterase 代謝；CSHT 約 3–5 分鐘；TCI model：Minto、Eleveld'],
      ['特殊族群', '肝功能不全時清除相對不受影響'],
      ['副作用', 'Apnea、心搏過慢、低血壓、胸壁僵硬、opioid-induced hyperalgesia'],
      ['停藥考量', STOP_TEXT.remifentanil.ga],
      ['逆轉方式', 'Naloxone'],
    ],
    sources: ["Miller's Anesthesia 10E", 'FDA Ultiva label'],
  },
  {
    id: 'flumazenil', name: 'Flumazenil', sub: 'Benzodiazepine 拮抗劑',
    rows: [
      ['作用機轉', 'Benzodiazepine receptor 競爭性拮抗'],
      ['適應症', '逆轉 benzodiazepine（含 Remimazolam）鎮靜'],
      ['劑量', `0.2 mg IV（約 15 秒），必要時每 60 秒重複 0.2 mg，總量上限 1 mg：${P}`],
      ['注意事項', '作用時間可能短於 benzodiazepine，有再鎮靜風險；不逆轉 Propofol 或 opioid；長期使用 benzodiazepine 者可能誘發戒斷或癲癇'],
    ],
    sources: [`FDA Flumazenil label：${P}`],
  },
  {
    id: 'naloxone', name: 'Naloxone', sub: 'Opioid 拮抗劑',
    rows: [
      ['作用機轉', 'Opioid receptor 競爭性拮抗'],
      ['適應症', '逆轉 opioid 呼吸抑制'],
      ['劑量', `術後 opioid 抑制：0.1–0.2 mg IV 分次，每 2–3 分鐘滴定：${P}`],
      ['注意事項', '作用時間可能短於 opioid，需持續監測再抑制；快速逆轉可能造成疼痛、高血壓、心律不整或肺水腫'],
    ],
    sources: [`FDA Naloxone label：${P}`],
  },
];

export const COMPARISONS: { title: string; head: string[]; rows: string[][] }[] = [
  {
    title: 'Propofol vs. Byfavo',
    head: ['項目', 'Propofol', 'Byfavo'],
    rows: [
      ['作用', 'GABA-A 正向調節', 'Benzodiazepine site'],
      ['代謝', `肝臟為主：${P}`, 'Esterase'],
      ['血流動力', '低血壓較常見', '通常較穩定（來源對話）'],
      ['逆轉', '無', 'Flumazenil'],
      ['止痛', '無', '無'],
    ],
  },
  {
    title: 'Alfentanil vs. Remifentanil',
    head: ['項目', 'Alfentanil', 'Remifentanil'],
    rows: [
      ['TCI model', 'Maitre', 'Minto、Eleveld'],
      ['常用術中 Cp', '50–150 ng/mL', '2–4 ng/mL'],
      ['代謝', '肝臟 CYP3A4/5', '非特異性 esterase'],
      ['肝功能不全', '清除率可能下降', '相對不受影響'],
      ['長時間輸注累積', '有', '極少'],
      ['CSHT（4 小時）', '58.2 min', '3–5 min'],
      ['停藥時間', '通常提前 20–40 min', '接近手術結束'],
      ['殘留術後止痛', '有，但不穩定', '極少'],
    ],
  },
];
