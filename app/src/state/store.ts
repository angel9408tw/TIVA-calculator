import { useSyncExternalStore } from 'react';
import { InfusionEvent, editEvent, isLikelyDuplicate, voidEvent } from '../engine/infusion';
import * as db from './db';
import { CaseData, DEFAULT_SETTINGS, Favorite, SavedCase, Settings, newCase } from './types';

export interface AppState {
  loaded: boolean;
  error: string | null;
  settings: Settings;
  favorites: Favorite[];
  current: CaseData | null;
  events: InfusionEvent[];
  history: SavedCase[];
  /** lastSeenAt as it was when the app reopened, for device-clock checks */
  previousSeenAt: number | null;
  recoveredOnLaunch: boolean;
}

let state: AppState = {
  loaded: false, error: null, settings: DEFAULT_SETTINGS, favorites: [], current: null, events: [], history: [], previousSeenAt: null, recoveredOnLaunch: false,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<AppState>) => { state = { ...state, ...patch }; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getState = () => state;

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const report = (e: unknown) => set({ error: e instanceof Error ? e.message : String(e) });

export async function init() {
  try {
    await db.purgeUnsavedEnded();
    const [s, favorites, open, history] = await Promise.all([db.loadSettings(), db.loadFavorites(), db.loadOpenCase(), db.loadHistory()]);
    const settings: Settings = { ...DEFAULT_SETTINGS, ...s, modes: { ...DEFAULT_SETTINGS.modes, ...(s.modes ?? {}) }, defaultConc: { ...DEFAULT_SETTINGS.defaultConc, ...(s.defaultConc ?? {}) } };
    set({
      loaded: true, settings, favorites, history,
      current: open?.data ?? null, events: open?.events ?? [],
      previousSeenAt: open?.data.lastSeenAt ?? null,
      recoveredOnLaunch: open?.data.status === 'active',
    });
  } catch (e) {
    set({ loaded: true });
    report(e);
  }
}

/* ---------- settings ---------- */
export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  set({ settings });
  db.saveSettings(settings).catch(report);
}

/* ---------- case ---------- */
export function startNewCase(seed?: (c: CaseData) => CaseData): CaseData {
  const now = Date.now();
  let c = newCase(uid(), now);
  if (seed) c = seed(c);
  set({ current: c, events: [], recoveredOnLaunch: false, previousSeenAt: null });
  db.saveCase(c).catch(report);
  return c;
}

export function updateCase(fn: (c: CaseData) => CaseData) {
  if (!state.current) return;
  const c = { ...fn(state.current), updatedAt: Date.now() };
  set({ current: c });
  db.saveCase(c).catch(report);
}

export function activateCase() {
  updateCase(c => ({ ...c, status: 'active', anesthesiaStartAt: c.anesthesiaStartAt ?? Date.now() }));
}

/** Persist "app was seen at" so a backwards clock jump can be detected next time. */
export function touchCase(now: number) {
  if (!state.current || state.current.status !== 'active') return;
  const c = { ...state.current, lastSeenAt: now };
  state = { ...state, current: c }; // no re-render needed
  db.saveCase(c).catch(report);
}

export type AddResult = { ok: true; event: InfusionEvent } | { ok: false; reason: 'duplicate' | 'no-case' };

export function addEvent(e: Omit<InfusionEvent, 'id' | 'caseId' | 'recordedAt'> & { recordedAt?: number }, opts?: { allowDuplicate?: boolean }): AddResult {
  if (!state.current) return { ok: false, reason: 'no-case' };
  const recordedAt = e.recordedAt ?? Date.now();
  const candidate = { ...e, caseId: state.current.id, recordedAt };
  if (!opts?.allowDuplicate && isLikelyDuplicate(state.events, candidate)) return { ok: false, reason: 'duplicate' };
  const event: InfusionEvent = { ...candidate, id: uid(), revisions: [] };
  set({ events: [...state.events, event] });
  db.upsertEvent(event).catch(report);
  return { ok: true, event };
}

export function editCaseEvent(id: string, patch: Partial<InfusionEvent>, reason?: string) {
  const events = editEvent(state.events, id, patch, Date.now(), reason);
  set({ events });
  const e = events.find(x => x.id === id);
  if (e) db.upsertEvent(e).catch(report);
}

export function voidCaseEvent(id: string, reason?: string) {
  const events = voidEvent(state.events, id, Date.now(), reason);
  set({ events });
  const e = events.find(x => x.id === id);
  if (e) db.upsertEvent(e).catch(report);
}

export async function endCase(keep: boolean) {
  if (!state.current) return;
  const c: CaseData = { ...state.current, status: 'ended', updatedAt: Date.now() };
  try {
    if (keep) {
      await db.saveCase(c, true);
      set({ current: null, events: [], history: [{ data: c, events: state.events, savedAt: Date.now() }, ...state.history] });
    } else {
      await db.deleteCase(c.id);
      set({ current: null, events: [] });
    }
  } catch (e) { report(e); }
}

export async function discardCurrent() {
  if (!state.current) return;
  const id = state.current.id;
  set({ current: null, events: [] });
  await db.deleteCase(id).catch(report);
}

export function dismissRecoveryPrompt() { set({ recoveredOnLaunch: false }); }

/* ---------- history ---------- */
export async function deleteHistoryCase(id: string) {
  set({ history: state.history.filter(h => h.data.id !== id) });
  await db.deleteCase(id).catch(report);
}

/* ---------- favorites ---------- */
const persistFavs = (favorites: Favorite[]) => { set({ favorites }); db.saveFavorites(favorites).catch(report); };
export function saveFavorite(f: Favorite) {
  const exists = state.favorites.some(x => x.id === f.id);
  const list = exists ? state.favorites.map(x => (x.id === f.id ? f : x)) : [...state.favorites, { ...f, sort: state.favorites.length }];
  persistFavs(list);
}
export function deleteFavorite(id: string) {
  persistFavs(state.favorites.filter(f => f.id !== id).map((f, i) => ({ ...f, sort: i })));
}
export function duplicateFavorite(id: string) {
  const f = state.favorites.find(x => x.id === id);
  if (f) saveFavorite({ ...f, id: uid(), name: `${f.name}（複製）` });
}
export function moveFavorite(id: string, dir: -1 | 1) {
  const list = [...state.favorites];
  const i = list.findIndex(f => f.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  persistFavs(list.map((f, k) => ({ ...f, sort: k })));
}
