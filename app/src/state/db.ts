/**
 * Local SQLite persistence. Nothing is sent off the device.
 * Infusion events are written one row at a time as soon as they are confirmed,
 * so a crash loses at most the event being typed.
 */
import * as SQLite from 'expo-sqlite';
import type { InfusionEvent } from '../engine/infusion';
import type { CaseData, Favorite, SavedCase, Settings } from './types';

export const SCHEMA_VERSION = 1;

export const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS favorites (id TEXT PRIMARY KEY NOT NULL, sort INTEGER NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL,            -- draft | active | ended
  saved INTEGER NOT NULL DEFAULT 0, -- 1 = user chose to keep in Case History
  data TEXT NOT NULL,              -- CaseData JSON (no names, IDs or chart numbers)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS infusion_events (
  id TEXT PRIMARY KEY NOT NULL,
  case_id TEXT NOT NULL,
  drug_id TEXT NOT NULL,
  type TEXT NOT NULL,
  t INTEGER NOT NULL,
  recorded_at INTEGER NOT NULL,
  voided INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL               -- full InfusionEvent JSON incl. revision history
);
CREATE INDEX IF NOT EXISTS idx_events_case ON infusion_events (case_id, t);
CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY NOT NULL,
  case_id TEXT NOT NULL,
  drug_id TEXT,
  kind TEXT NOT NULL,              -- taper | stop | syringe
  fire_at INTEGER NOT NULL,
  confirmed_at INTEGER NOT NULL,   -- only physician-confirmed times create reminders
  status TEXT NOT NULL             -- scheduled | snoozed | acknowledged | cancelled
);
`;

let db: SQLite.SQLiteDatabase | null = null;

export async function openDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  const d = await SQLite.openDatabaseAsync('anesthesia-assistant.db');
  await d.execAsync(SCHEMA);
  await d.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', 'schema_version', String(SCHEMA_VERSION));
  db = d;
  return d;
}

const parse = <T>(s: string | null | undefined, fallback: T): T => {
  try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; }
};

export async function loadSettings(): Promise<Partial<Settings>> {
  const d = await openDb();
  const row = await d.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', 'settings');
  return parse(row?.value, {});
}
export async function saveSettings(s: Settings) {
  const d = await openDb();
  await d.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', 'settings', JSON.stringify(s));
}

export async function loadFavorites(): Promise<Favorite[]> {
  const d = await openDb();
  const rows = await d.getAllAsync<{ data: string }>('SELECT data FROM favorites ORDER BY sort');
  return rows.map(r => parse<Favorite | null>(r.data, null)).filter((f): f is Favorite => !!f);
}
export async function saveFavorites(list: Favorite[]) {
  const d = await openDb();
  await d.withTransactionAsync(async () => {
    await d.runAsync('DELETE FROM favorites');
    for (const f of list) await d.runAsync('INSERT INTO favorites (id, sort, data, updated_at) VALUES (?, ?, ?, ?)', f.id, f.sort, JSON.stringify(f), Date.now());
  });
}

export async function saveCase(c: CaseData, saved = false) {
  const d = await openDb();
  await d.runAsync(
    'INSERT INTO cases (id, status, saved, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, saved = MAX(saved, excluded.saved), data = excluded.data, updated_at = excluded.updated_at',
    c.id, c.status, saved ? 1 : 0, JSON.stringify(c), c.createdAt, c.updatedAt,
  );
}

export async function upsertEvent(e: InfusionEvent) {
  const d = await openDb();
  await d.runAsync(
    'INSERT OR REPLACE INTO infusion_events (id, case_id, drug_id, type, t, recorded_at, voided, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    e.id, e.caseId, e.drugId, e.type, e.t, e.recordedAt, e.voided ? 1 : 0, JSON.stringify(e),
  );
}

async function eventsFor(caseId: string): Promise<InfusionEvent[]> {
  const d = await openDb();
  const rows = await d.getAllAsync<{ data: string }>('SELECT data FROM infusion_events WHERE case_id = ? ORDER BY t, recorded_at', caseId);
  return rows.map(r => parse<InfusionEvent | null>(r.data, null)).filter((e): e is InfusionEvent => !!e);
}

/** The most recent draft or active case, with its events, for crash/close recovery. */
export async function loadOpenCase(): Promise<{ data: CaseData; events: InfusionEvent[] } | null> {
  const d = await openDb();
  const row = await d.getFirstAsync<{ data: string }>("SELECT data FROM cases WHERE status IN ('draft', 'active') ORDER BY updated_at DESC LIMIT 1");
  const data = parse<CaseData | null>(row?.data, null);
  if (!data) return null;
  return { data, events: await eventsFor(data.id) };
}

export async function loadHistory(): Promise<SavedCase[]> {
  const d = await openDb();
  const rows = await d.getAllAsync<{ data: string; updated_at: number }>("SELECT data, updated_at FROM cases WHERE saved = 1 AND status = 'ended' ORDER BY updated_at DESC");
  const out: SavedCase[] = [];
  for (const r of rows) {
    const data = parse<CaseData | null>(r.data, null);
    if (data) out.push({ data, events: await eventsFor(data.id), savedAt: r.updated_at });
  }
  return out;
}

export async function deleteCase(id: string) {
  const d = await openDb();
  await d.withTransactionAsync(async () => {
    await d.runAsync('DELETE FROM infusion_events WHERE case_id = ?', id);
    await d.runAsync('DELETE FROM reminders WHERE case_id = ?', id);
    await d.runAsync('DELETE FROM cases WHERE id = ?', id);
  });
}

/** Ended cases the user did not choose to keep are removed (Case History is opt-in). */
export async function purgeUnsavedEnded() {
  const d = await openDb();
  const rows = await d.getAllAsync<{ id: string }>("SELECT id FROM cases WHERE status = 'ended' AND saved = 0");
  for (const r of rows) await deleteCase(r.id);
}
