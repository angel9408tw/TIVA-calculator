/**
 * Event-based infusion tracking.
 *
 * Cumulative amounts are always recomputed from timestamped events
 * (sum of rate × time × concentration per segment, plus confirmed boluses).
 * Nothing is accumulated per screen tick, so backgrounding, closing or
 * restarting the app cannot drift the totals.
 *
 * All results are estimates from manually recorded events. They are not
 * synchronised with a physical pump.
 */
import { Conc, concToUgPerMl, isFiniteNum } from './units';

export type EventType = 'start' | 'rate' | 'pause' | 'resume' | 'stop' | 'syringe' | 'bolus';

export interface SyringeLoad {
  capacityMl: number;
  fillMl: number;
  primingMl: number;
}

export interface Revision {
  at: number;
  reason?: string;
  previous: Partial<InfusionEvent>;
}

export interface InfusionEvent {
  id: string;
  caseId: string;
  drugId: string;
  type: EventType;
  /** clinical time of the event (ms since epoch) */
  t: number;
  /** when it was entered in the app (ms since epoch) */
  recordedAt: number;
  rateMlHr?: number;
  conc?: Conc;
  syringe?: SyringeLoad;
  bolusMl?: number;
  /** true when the bolus was drawn from the infusion syringe */
  bolusFromSyringe?: boolean;
  note?: string;
  voided?: boolean;
  revisions?: Revision[];
}

export type DrugStatus = 'idle' | 'running' | 'paused' | 'stopped';

export interface Segment {
  from: number;
  to: number;
  rateMlHr: number;
  concUgMl: number;
  volumeMl: number;
  ug: number;
}

export interface SyringeState {
  capacityMl: number;
  loadedMl: number;
  usedMl: number;
  remainingMl: number;
  remainingUg: number;
  /** null when paused, stopped or rate is 0 */
  minutesToEmpty: number | null;
  emptyAt: number | null;
  count: number;
}

export interface DrugSummary {
  status: DrugStatus;
  rateMlHr: number;
  conc: Conc | null;
  concUgMl: number | null;
  startedAt: number | null;
  stoppedAt: number | null;
  runningMinutes: number;
  infusedMl: number;
  infusionUg: number;
  bolusMl: number;
  bolusUg: number;
  bolusCount: number;
  totalUg: number;
  segments: Segment[];
  syringe: SyringeState | null;
  warnings: string[];
}

const byTime = (a: InfusionEvent, b: InfusionEvent) => a.t - b.t || a.recordedAt - b.recordedAt;

export function activeEvents(events: InfusionEvent[], drugId?: string): InfusionEvent[] {
  return events.filter(e => !e.voided && (drugId == null || e.drugId === drugId)).sort(byTime);
}

export function summarizeDrug(events: InfusionEvent[], drugId: string, now: number): DrugSummary {
  const evs = activeEvents(events, drugId).filter(e => e.t <= now);
  const s: DrugSummary = {
    status: 'idle', rateMlHr: 0, conc: null, concUgMl: null, startedAt: null, stoppedAt: null, runningMinutes: 0,
    infusedMl: 0, infusionUg: 0, bolusMl: 0, bolusUg: 0, bolusCount: 0, totalUg: 0, segments: [], syringe: null, warnings: [],
  };
  type Syr = { capacityMl: number; loadedMl: number; usedMl: number; count: number };
  let syr = null as Syr | null;
  let segStart: number | null = null;

  const closeSegment = (until: number) => {
    if (s.status !== 'running' || segStart == null || s.concUgMl == null) return;
    const dtHr = Math.max(0, until - segStart) / 3_600_000;
    const volumeMl = s.rateMlHr * dtHr;
    const ug = volumeMl * s.concUgMl;
    if (until > segStart) s.segments.push({ from: segStart, to: until, rateMlHr: s.rateMlHr, concUgMl: s.concUgMl, volumeMl, ug });
    s.infusedMl += volumeMl;
    s.infusionUg += ug;
    s.runningMinutes += dtHr * 60;
    if (syr) syr.usedMl += volumeMl;
    segStart = until;
  };

  const setConc = (c?: Conc) => {
    if (!c) return;
    const u = concToUgPerMl(c);
    if (u.ok) { s.conc = c; s.concUgMl = u.value; } else s.warnings.push(`濃度紀錄無效：${u.error}`);
  };

  const loadSyringe = (l?: SyringeLoad) => {
    if (!l) return;
    const loadedMl = Math.max(0, l.fillMl - (l.primingMl || 0));
    syr = { capacityMl: l.capacityMl, loadedMl, usedMl: 0, count: (syr?.count ?? 0) + 1 };
  };

  for (const e of evs) {
    closeSegment(e.t);
    switch (e.type) {
      case 'start':
        setConc(e.conc);
        loadSyringe(e.syringe);
        if (s.concUgMl == null) { s.warnings.push('開始輸注缺少藥液濃度'); break; }
        s.rateMlHr = isFiniteNum(e.rateMlHr) && e.rateMlHr >= 0 ? e.rateMlHr : 0;
        s.status = 'running';
        s.startedAt ??= e.t;
        s.stoppedAt = null;
        segStart = e.t;
        break;
      case 'rate':
        if (isFiniteNum(e.rateMlHr) && e.rateMlHr >= 0) s.rateMlHr = e.rateMlHr;
        break;
      case 'pause':
        if (s.status === 'running') s.status = 'paused';
        segStart = null;
        break;
      case 'resume':
        if (isFiniteNum(e.rateMlHr) && e.rateMlHr >= 0) s.rateMlHr = e.rateMlHr;
        if (s.status === 'paused') { s.status = 'running'; segStart = e.t; }
        break;
      case 'stop':
        if (s.status === 'running' || s.status === 'paused') { s.status = 'stopped'; s.stoppedAt = e.t; }
        segStart = null;
        break;
      case 'syringe':
        // Replacing a syringe (optionally with a new concentration) never clears cumulative totals.
        setConc(e.conc);
        loadSyringe(e.syringe);
        if (s.status === 'running') segStart = e.t;
        break;
      case 'bolus': {
        const c = e.conc ? concToUgPerMl(e.conc) : null;
        const concUg = c && c.ok ? c.value : s.concUgMl;
        if (!isFiniteNum(e.bolusMl) || e.bolusMl < 0 || concUg == null) { s.warnings.push('Bolus 紀錄缺少體積或濃度'); break; }
        s.bolusMl += e.bolusMl;
        s.bolusUg += e.bolusMl * concUg;
        s.bolusCount += 1;
        if (e.bolusFromSyringe && syr) syr.usedMl += e.bolusMl;
        break;
      }
    }
  }
  closeSegment(now);
  s.totalUg = s.infusionUg + s.bolusUg;

  const sy = syr as Syr | null;
  if (sy) {
    const remainingMl = Math.max(0, sy.loadedMl - sy.usedMl);
    const flowing = s.status === 'running' && s.rateMlHr > 0;
    const minutesToEmpty = flowing ? (remainingMl / s.rateMlHr) * 60 : null;
    s.syringe = {
      capacityMl: sy.capacityMl, loadedMl: sy.loadedMl, usedMl: sy.usedMl, remainingMl,
      remainingUg: s.concUgMl != null ? remainingMl * s.concUgMl : 0,
      minutesToEmpty, emptyAt: minutesToEmpty != null ? now + minutesToEmpty * 60_000 : null, count: sy.count,
    };
    if (sy.usedMl > sy.loadedMl + 1e-9) s.warnings.push('紀錄的使用量已超過注射器裝填量，請核對實際注射器');
  }
  return s;
}

/* ---------- Editing with audit trail ---------- */

export function editEvent(events: InfusionEvent[], id: string, patch: Partial<InfusionEvent>, at: number, reason?: string): InfusionEvent[] {
  return events.map(e => {
    if (e.id !== id) return e;
    const previous: Partial<InfusionEvent> = {};
    for (const k of Object.keys(patch) as (keyof InfusionEvent)[]) (previous as Record<string, unknown>)[k] = e[k];
    return { ...e, ...patch, id: e.id, revisions: [...(e.revisions ?? []), { at, reason, previous }] };
  });
}

export function voidEvent(events: InfusionEvent[], id: string, at: number, reason = '刪除／復原'): InfusionEvent[] {
  return editEvent(events, id, { voided: true }, at, reason);
}

/* ---------- Duplicate taps ---------- */

/** True if an equivalent event for the same drug was recorded within `windowMs`. */
export function isLikelyDuplicate(events: InfusionEvent[], next: Omit<InfusionEvent, 'id'>, windowMs = 3000): boolean {
  return events.some(
    e => !e.voided && e.drugId === next.drugId && e.type === next.type &&
      Math.abs(e.recordedAt - next.recordedAt) <= windowMs &&
      (e.bolusMl ?? null) === (next.bolusMl ?? null) && (e.rateMlHr ?? null) === (next.rateMlHr ?? null),
  );
}

/* ---------- Device clock checks ---------- */

export function clockWarnings(events: InfusionEvent[], now: number, lastSeenAt: number | null): string[] {
  const w: string[] = [];
  if (lastSeenAt != null && now < lastSeenAt - 60_000) w.push('裝置時間似乎被往回調整，請核對輸注紀錄。');
  if (events.some(e => !e.voided && e.t > now + 120_000)) w.push('有紀錄的時間晚於目前時間，該筆尚未計入累積量，請核對。');
  return w;
}
