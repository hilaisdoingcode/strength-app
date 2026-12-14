/**
 * Import from Apple Health through an iOS Shortcut. A web app can't read HealthKit, so the Shortcut
 * copies lines like these to the clipboard, and the app reads them:
 *
 *   sleep;<start>;<end>;<value>
 *   rhr;<start>;<end>;<value>
 *   workout;<start>;<end>;<value>;<name>
 *
 * Dates may be ISO 8601 (preferred) or a local format; values may carry units ("58 count/min").
 * The parser is forgiving: unknown lines are counted and skipped.
 */
import type { Body, CardioLog, CardioType, HealthData } from '../types';
import { toDay } from './cycle';
import { upsertByDate } from './body';

export interface Parsed {
  sleep: { date: string; hours: number; bed: string; wake: string }[];
  rhr: { date: string; bpm: number }[];
  workouts: CardioLog[];
  skipped: number;
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const HE_MONTHS = ['ינו', 'פבר', 'מר', 'אפר', 'מאי', 'יונ', 'יול', 'אוג', 'ספט', 'אוק', 'נוב', 'דצמ'];

/** Parse a date from a Shortcut: ISO 8601, "14/12/2026, 23:05", "14.12.2026 23:05" or "Dec 14, 2026 at 11:05 PM". */
export function parseDateLoose(raw: string): Date | null {
  const s = raw.trim().replace(/\u200f|\u200e|\u202f/g, ' ');
  if (!s) return null;
  if (/^\d{4}-\d\d-\d\d/.test(s)) {
    const d = new Date(s.replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }
  let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[,\s]+(?:at\s+|בשעה\s+)?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
  if (m) {
    const y = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
    let h = Number(m[4] ?? 0);
    if (m[7]?.toUpperCase() === 'PM' && h < 12) h += 12;
    if (m[7]?.toUpperCase() === 'AM' && h === 12) h = 0;
    return new Date(y, Number(m[2]) - 1, Number(m[1]), h, Number(m[5] ?? 0), Number(m[6] ?? 0));
  }
  m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:[,\s]+(?:at\s+)?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i);
  if (m && MONTHS[m[1].toLowerCase()] != null) {
    let h = Number(m[4] ?? 0);
    if (m[7]?.toUpperCase() === 'PM' && h < 12) h += 12;
    if (m[7]?.toUpperCase() === 'AM' && h === 12) h = 0;
    return new Date(Number(m[3]), MONTHS[m[1].toLowerCase()], Number(m[2]), h, Number(m[5] ?? 0), Number(m[6] ?? 0));
  }
  // Hebrew: "14 בדצמבר 2026 בשעה 7:05" / "14 בדצמ׳ 2026, 23:05"
  m = s.match(/^(\d{1,2})\s+ב?([\u05d0-\u05ea]+)[\u05f3']?\s+(\d{4})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const mi = HE_MONTHS.findIndex((p) => m![2].startsWith(p));
    if (mi >= 0) return new Date(Number(m[3]), mi, Number(m[1]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0));
  }
  const d = new Date(s.replace(/\s+at\s+/i, ' '));
  return isNaN(d.getTime()) ? null : d;
}

const num = (s: string | undefined): number | null => {
  const m = (s ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

/** Watch workout name → our type. Strength is logged in the app itself, so it's skipped (null). */
export function workoutType(name: string): CardioType | null {
  const n = name.toLowerCase();
  if (/strength|functional|כוח|פונקציונלי|core|ליבה/.test(n)) return null;
  if (/pilates|פילאטיס/.test(n)) return 'pilates';
  if (/walk|hik|הליכה|טיול/.test(n)) return 'walk';
  if (/run|ריצה/.test(n)) return 'run';
  if (/cycl|bik|אופניים|רכיבה/.test(n)) return 'bike';
  if (/ellip|אליפטי/.test(n)) return 'elliptical';
  if (/stair|מדרגות/.test(n)) return 'stairs';
  if (/swim|שחייה/.test(n)) return 'swim';
  if (/dance|yoga|barre|class|ריקוד|יוגה|זומבה|hiit/.test(n)) return 'class';
  return 'other';
}

function mergedHours(intervals: [number, number][]): number {
  const iv = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let cur: [number, number] | null = null;
  for (const [s, e] of iv) {
    if (!cur || s > cur[1]) {
      if (cur) total += cur[1] - cur[0];
      cur = [s, e];
    } else cur[1] = Math.max(cur[1], e);
  }
  if (cur) total += cur[1] - cur[0];
  return total / 3_600_000;
}

export function parseHealthText(text: string): Parsed {
  const nights = new Map<string, [number, number][]>();
  const rhrDays = new Map<string, number[]>();
  const workouts: CardioLog[] = [];
  let skipped = 0;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const f = line.split(/\s*[;|\t]\s*/);
    const kind = f[0]?.toLowerCase();
    const start = parseDateLoose(f[1] ?? '');
    const end = parseDateLoose(f[2] ?? '') ?? start;
    if (!start || !end || !['sleep', 'rhr', 'workout'].includes(kind)) {
      skipped++;
      continue;
    }
    if (kind === 'sleep') {
      if (end.getTime() <= start.getTime()) { skipped++; continue; }
      const key = toDay(end); // the night belongs to the morning you woke up
      nights.set(key, [...(nights.get(key) ?? []), [start.getTime(), end.getTime()]]);
    } else if (kind === 'rhr') {
      const v = num(f[3]);
      if (v == null || v < 30 || v > 150) { skipped++; continue; }
      const key = toDay(start);
      rhrDays.set(key, [...(rhrDays.get(key) ?? []), v]);
    } else {
      const name = f[4] ?? f[3] ?? '';
      const type = workoutType(name);
      const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
      if (type == null || minutes < 5) { skipped++; continue; }
      const energy = /cal|קל/i.test(f[3] ?? '') ? num(f[3]) : null;
      workouts.push({
        id: `hk-${start.toISOString()}`,
        date: toDay(start),
        type,
        minutes,
        kcal: energy && energy > 0 ? Math.round(energy) : undefined,
        source: 'health',
      });
    }
  }

  const sleep = [...nights.entries()]
    .map(([date, iv]) => {
      const bed = new Date(Math.min(...iv.map((x) => x[0])));
      const wake = new Date(Math.max(...iv.map((x) => x[1])));
      const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      return { date, hours: Math.round(mergedHours(iv) * 10) / 10, bed: hhmm(bed), wake: hhmm(wake) };
    })
    .filter((n) => n.hours >= 1 && n.hours <= 16)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rhr = [...rhrDays.entries()]
    .map(([date, vs]) => ({ date, bpm: Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return { sleep, rhr, workouts, skipped };
}

/** Merge an import into the body data. Re-importing the same days replaces them; workouts are not duplicated. */
export function mergeHealth(body: Body, p: Parsed, now = new Date()): { body: Body; added: { nights: number; days: number; workouts: number } } {
  let sleep = body.health.sleep;
  for (const n of p.sleep) sleep = upsertByDate(sleep, n);
  let rhr = body.health.rhr;
  for (const r of p.rhr) rhr = upsertByDate(rhr, r);
  const fresh = p.workouts.filter(
    (w) =>
      !body.cardio.some((c) => c.id === w.id) &&
      // a workout typed in by hand on the same day and type counts as the same one
      !body.cardio.some((c) => c.source !== 'health' && c.date === w.date && c.type === w.type),
  );
  const cardio = [...body.cardio, ...fresh].sort((a, b) => a.date.localeCompare(b.date));
  const health: HealthData = { sleep, rhr, lastImport: now.toISOString() };
  return { body: { ...body, cardio, health }, added: { nights: p.sleep.length, days: p.rhr.length, workouts: fresh.length } };
}
