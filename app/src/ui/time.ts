/** "HH:MM" (24 h) → timestamp on the day closest to `now` (within ±12 h). null if invalid. */
export function parseClock(text: string, now = Date.now()): number | null {
  const m = /^\s*([01]?\d|2[0-3])[:：]?([0-5]\d)\s*$/.exec(text);
  if (!m) return null;
  const d = new Date(now);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  let t = d.getTime();
  if (t - now > 12 * 3_600_000) t -= 86_400_000;
  if (now - t > 12 * 3_600_000) t += 86_400_000;
  return t;
}

export function clockText(t: number | null | undefined): string {
  if (t == null || !Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
