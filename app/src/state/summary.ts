import { CALC_DRUGS, comboById } from '../data/drugs';
import { InfusionEvent, activeEvents, summarizeDrug } from '../engine/infusion';
import { AIRWAY_LABEL, CaseData, DEPTH_LABEL, Settings, VENT_LABEL } from './types';

const t = (x: number | null | undefined) => {
  if (x == null) return '—';
  const d = new Date(x);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const r = (x: number, n = 2) => (Number.isFinite(x) ? String(+x.toFixed(n)) : '—');
const amt = (ug: number, mass: 'mg' | 'μg') => (mass === 'mg' ? `${r(ug / 1000)} mg` : `${r(ug, 1)} μg`);

export function caseSummaryText(c: CaseData, events: InfusionEvent[], settings: Settings, now = Date.now()): string {
  const combo = comboById(c.comboId ?? '');
  const p = c.profile;
  const end = c.recovery.endAt ?? now;
  const lines = [
    'Anesthesia Assistant — Case Summary（依手動紀錄估計）',
    `麻醉方式：${c.mode ? settings.modes[c.mode].name : '—'}｜${c.airway ? AIRWAY_LABEL[c.airway] : '—'}｜${c.ventilation ? VENT_LABEL[c.ventilation] : '—'}｜${c.depth ? DEPTH_LABEL[c.depth] : '—'}`,
    `病人：${p.age ?? '—'} 歲 ${p.sex === 'male' ? '男' : p.sex === 'female' ? '女' : ''}｜TBW ${p.weightKg ?? '—'} kg｜身高 ${p.heightCm ?? '—'} cm｜ASA ${p.asa ?? '—'}`,
    `給藥計算體重：${c.dosingWeight.kind} ${c.dosingWeight.kg ?? '—'} kg`,
    `麻醉時間：${t(c.anesthesiaStartAt)}–${t(c.recovery.endAt)}`,
  ];
  for (const d of combo?.drugs ?? []) {
    const def = CALC_DRUGS[d];
    const s = summarizeDrug(events, d, end);
    lines.push('', `【${def.name}】濃度 ${s.conc ? `${s.conc.value} ${s.conc.unit}` : '—'}｜注射器 ${s.syringe?.count ?? 0} 支`);
    for (const seg of s.segments) lines.push(`  ${t(seg.from)}–${t(seg.to)}  ${r(seg.rateMlHr)} mL/hr（${r(seg.volumeMl)} mL，${amt(seg.ug, def.mass)}）`);
    for (const e of activeEvents(events, d).filter(e => e.type === 'bolus')) {
      lines.push(`  Bolus ${t(e.t)}  ${r(e.bolusMl ?? 0)} mL${e.conc ? ` @ ${e.conc.value} ${e.conc.unit}` : ''}${e.note ? `（${e.note}）` : ''}`);
    }
    lines.push(`  累積：infusion ${amt(s.infusionUg, def.mass)} ＋ bolus ${amt(s.bolusUg, def.mass)} ＝ ${amt(s.totalUg, def.mass)}`);
    lines.push(`  停藥時間：${t(s.stoppedAt)}`);
  }
  const rc = c.recovery;
  lines.push('', `清醒 ${t(rc.awakeAt)}｜拔管 ${t(rc.extubatedAt)}｜離開 OR ${t(rc.leftOrAt)}`);
  if (c.notes) lines.push(`備註：${c.notes}`);
  return lines.join('\n');
}

export function caseEventsCsv(c: CaseData, events: InfusionEvent[]): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['case_id', 'drug', 'type', 'time', 'rate_mL_hr', 'bolus_mL', 'conc', 'conc_unit', 'syringe_fill_mL', 'priming_mL', 'voided', 'revisions', 'note']];
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    rows.push([c.id, e.drugId, e.type, new Date(e.t).toISOString(), String(e.rateMlHr ?? ''), String(e.bolusMl ?? ''), String(e.conc?.value ?? ''), e.conc?.unit ?? '',
      String(e.syringe?.fillMl ?? ''), String(e.syringe?.primingMl ?? ''), e.voided ? '1' : '0', String(e.revisions?.length ?? 0), e.note ?? '']);
  }
  return rows.map(r => r.map(q).join(',')).join('\n');
}
