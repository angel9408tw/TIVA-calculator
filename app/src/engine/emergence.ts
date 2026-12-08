/**
 * Reference rows only. These are not personalised stop-time predictions.
 * The physician confirms any planned time separately.
 */
export interface AlfentanilStopRow {
  fromMin: number;
  toMin: number;
  label: string;
  stopBeforeEndMin: [number, number];
}

/** Clinical estimate compiled from PK reasoning (source conversation); Pending Clinical Review. 3–4 h has no row in the source. */
export const ALFENTANIL_STOP_TABLE: AlfentanilStopRow[] = [
  { fromMin: 0, toMin: 30, label: '< 30 分鐘', stopBeforeEndMin: [10, 15] },
  { fromMin: 30, toMin: 60, label: '30–60 分鐘', stopBeforeEndMin: [15, 20] },
  { fromMin: 60, toMin: 120, label: '1–2 小時', stopBeforeEndMin: [20, 30] },
  { fromMin: 120, toMin: 180, label: '2–3 小時', stopBeforeEndMin: [30, 40] },
  { fromMin: 240, toMin: Infinity, label: '> 4 小時', stopBeforeEndMin: [40, 60] },
];

export function alfentanilStopRow(infusionMinutes: number): AlfentanilStopRow | null {
  if (!Number.isFinite(infusionMinutes) || infusionMinutes < 0) return null;
  return ALFENTANIL_STOP_TABLE.find(r => infusionMinutes >= r.fromMin && infusionMinutes < r.toMin) ?? null;
}

export const CSHT_4H: { drug: string; minutes: string }[] = [
  { drug: 'Remifentanil', minutes: '3–5' },
  { drug: 'Sufentanil', minutes: '33.9' },
  { drug: 'Alfentanil', minutes: '58.2' },
  { drug: 'Fentanyl', minutes: '262.5' },
];
