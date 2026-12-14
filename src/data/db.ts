import { openDB, type IDBPDatabase } from 'idb';
import type { AppData, Body, Program, Session } from '../types';
import { migrateProgram, seedProgram, seedStates } from './program';

const DB_NAME = 'strength-app';
let dbPromise: Promise<IDBPDatabase> | null = null;

function db() {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore('kv');
      d.createObjectStore('sessions', { keyPath: 'id' });
    },
  });
  return dbPromise;
}

export type KvKey = 'program' | 'states' | 'meta' | 'active' | 'body';

export const emptyBody = (): Body => ({ periods: [], periodEnds: {}, weights: [], measurements: [], cardio: [], intake: [], health: { rhr: [], ex: [] } });

/** Fill in parts of Body that an older version (or backup) didn't have. */
export const withBody = (b: Partial<Body> | null | undefined): Body => {
  const e = emptyBody();
  return { ...e, ...(b ?? {}), health: { rhr: b?.health?.rhr ?? [], ex: b?.health?.ex ?? [], lastImport: b?.health?.lastImport } };
};

export async function kvSet(key: KvKey, value: unknown) {
  await (await db()).put('kv', value, key);
}

export async function putSession(s: Session) {
  await (await db()).put('sessions', s);
}

export async function deleteSessionDb(id: string) {
  await (await db()).delete('sessions', id);
}

export async function loadAll(): Promise<AppData> {
  const d = await db();
  const [program, states, meta, active, body, sessions] = await Promise.all([
    d.get('kv', 'program'),
    d.get('kv', 'states'),
    d.get('kv', 'meta'),
    d.get('kv', 'active'),
    d.get('kv', 'body'),
    d.getAll('sessions'),
  ]);
  const migrated = program ? migrateProgram(program as Program) : undefined;
  const data: AppData = {
    program: migrated ?? seedProgram(),
    states: states ?? seedStates(),
    meta: meta ?? { installedAt: new Date().toISOString(), onboarded: false, lastVariant: {} },
    active: active ?? null,
    body: withBody(body as Partial<Body> | undefined),
    sessions: (sessions as Session[]).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
  };
  if (!program || migrated !== program) await kvSet('program', data.program);
  if (!states) await kvSet('states', data.states);
  if (!meta) await kvSet('meta', data.meta);
  return data;
}

/** Replace everything (used by "Import backup"). */
export async function saveAll(data: AppData) {
  const d = await db();
  const tx = d.transaction(['kv', 'sessions'], 'readwrite');
  const kv = tx.objectStore('kv');
  await kv.put(data.program, 'program');
  await kv.put(data.states, 'states');
  await kv.put(data.meta, 'meta');
  await kv.put(data.active, 'active');
  await kv.put(data.body, 'body');
  const ss = tx.objectStore('sessions');
  await ss.clear();
  for (const s of data.sessions) await ss.put(s);
  await tx.done;
}

/** Ask the browser not to evict our data. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
