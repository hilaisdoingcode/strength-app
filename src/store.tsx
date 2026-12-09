import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, Session } from './types';
import { deleteSessionDb, kvSet, loadAll, putSession, saveAll, type KvKey } from './data/db';

type Patch = Partial<Pick<AppData, KvKey>>;

interface Store {
  data: AppData;
  /** Update and persist part of the data. */
  patch: (p: Patch) => void;
  /** Always the latest data (safe inside event handlers). */
  get: () => AppData;
  addSession: (s: Session) => void;
  removeSession: (id: string) => void;
  replaceAll: (d: AppData) => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<AppData | null>(null);

  useEffect(() => {
    loadAll()
      .then((d) => {
        ref.current = d;
        setData(d);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const patch = useCallback((p: Patch) => {
    const next = { ...ref.current!, ...p };
    ref.current = next;
    setData(next);
    for (const k of Object.keys(p) as KvKey[]) void kvSet(k, p[k] ?? null);
  }, []);

  const addSession = useCallback((s: Session) => {
    const cur = ref.current!;
    const next = { ...cur, sessions: [...cur.sessions.filter((x) => x.id !== s.id), s] };
    ref.current = next;
    setData(next);
    void putSession(s);
  }, []);

  const removeSession = useCallback((id: string) => {
    const cur = ref.current!;
    const next = { ...cur, sessions: cur.sessions.filter((x) => x.id !== id) };
    ref.current = next;
    setData(next);
    void deleteSessionDb(id);
  }, []);

  const replaceAll = useCallback(async (d: AppData) => {
    await saveAll(d);
    ref.current = d;
    setData(d);
  }, []);

  const get = useCallback(() => ref.current!, []);

  const value = useMemo(() => (data ? { data, patch, get, addSession, removeSession, replaceAll } : null), [data, patch, get, addSession, removeSession, replaceAll]);

  if (error) return <div className="loading">שגיאה בטעינת הנתונים: {error}</div>;
  if (!value) return <div className="loading">טוען…</div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
