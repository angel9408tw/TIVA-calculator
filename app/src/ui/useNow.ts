import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Re-render on a timer. Totals are recomputed from timestamps, never accumulated per tick. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    const sub = AppState.addEventListener('change', st => { if (st === 'active') setNow(Date.now()); });
    return () => { clearInterval(id); sub.remove(); };
  }, [intervalMs]);
  return now;
}
