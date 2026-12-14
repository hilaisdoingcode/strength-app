/**
 * Import from Apple Health through an iOS Shortcut. A web app can't read HealthKit, so the Shortcut
 * copies lines like these to the clipboard, and the app reads them:
 *
 *   rhr;<start>;<end>;<value>
 *   ex;<start>;<end>;<minutes>          (Apple Exercise Time; also recognised under an rhr; prefix,
 *                                        because a short sample whose value equals its length is exercise)
 *   workout;<start>;<end>;<value>;<name>
 *   weight;<date>;<kg>                   (past weigh-ins, e.g. copied from another app)
 *
 * Dates may be ISO 8601 (preferred) or a local format; values may carry units ("58 count/min").
 * The parser is forgiving: unknown lines are counted and skipped.
 */
import type { Body, CardioLog, CardioType, HealthData } from '../types';
import { toDay } from './cycle';
import { upsertByDate } from './body';

export interface Parsed {
  rhr: { date: string; bpm: number }[];
  ex: { date: string; min: number }[];
  weights: { date: string; kg: number }[];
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

export function parseHealthText(text: string): Parsed {
  const rhrDays = new Map<string, number[]>();
  const exDays = new Map<string, number>();
  const weightDays = new Map<string, number>();
  const workouts: CardioLog[] = [];
  let skipped = 0;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const f = line.split(/\s*[;|\t]\s*/);
    let kind = f[0]?.toLowerCase();
    if (kind === 'exercise') kind = 'ex';
    if (kind === 'weight' || kind === 'w') {
      const d = parseDateLoose(f[1] ?? '');
      const kg = num(f[f.length - 1]);
      if (!d || kg == null || kg < 25 || kg > 300 || f.length < 3) { skipped++; continue; }
      weightDays.set(toDay(d), Math.round(kg * 10) / 10);
      continue;
    }
    const start = parseDateLoose(f[1] ?? '');
    const end = parseDateLoose(f[2] ?? '') ?? start;
    if (!start || !end || !['rhr', 'ex', 'workout'].includes(kind)) {
      skipped++;
      continue;
    }
    const v0 = num(f[3]);
    const spanMin = (end.getTime() - start.getTime()) / 60_000;
    if (kind === 'rhr' && v0 != null && spanMin > 0 && spanMin <= 240 && Math.abs(spanMin - v0) <= 1.5) kind = 'ex';
    if (kind === 'ex') {
      if (v0 == null || v0 < 0) { skipped++; continue; }
      // the value is minutes, or seconds when the Shortcut used another unit
      const min = spanMin > 0 && Math.abs(spanMin * 60 - v0) <= 90 && Math.abs(spanMin - v0) > 1.5 ? v0 / 60 : v0;
      const key = toDay(start);
      exDays.set(key, (exDays.get(key) ?? 0) + min);
    } else if (kind === 'rhr') {
      const v = v0;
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

  const rhr = [...rhrDays.entries()]
    .map(([date, vs]) => ({ date, bpm: Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const ex = [...exDays.entries()].map(([date, m]) => ({ date, min: Math.round(m) })).sort((a, b) => a.date.localeCompare(b.date));
  const weights = [...weightDays.entries()].map(([date, kg]) => ({ date, kg })).sort((a, b) => a.date.localeCompare(b.date));
  return { rhr, ex, weights, workouts, skipped };
}

/** Merge an import into the body data. Re-importing the same days replaces them; workouts are not duplicated. */
export function mergeHealth(body: Body, p: Parsed, now = new Date()): { body: Body; added: { days: number; exDays: number; weights: number; workouts: number } } {
  let rhr = body.health.rhr;
  // a day fixed by hand keeps the hand-typed value
  const manualRhr = new Set(rhr.filter((x) => x.manual).map((x) => x.date));
  for (const r of p.rhr) if (!manualRhr.has(r.date)) rhr = upsertByDate(rhr, r);
  let ex = body.health.ex ?? [];
  const manualEx = new Set(ex.filter((x) => x.manual).map((x) => x.date));
  for (const e of p.ex) if (!manualEx.has(e.date)) ex = upsertByDate(ex, e);
  const fresh = p.workouts.filter(
    (w) =>
      !body.cardio.some((c) => c.id === w.id) &&
      // a workout typed in by hand on the same day and type counts as the same one
      !body.cardio.some((c) => c.source !== 'health' && c.date === w.date && c.type === w.type),
  );
  const cardio = [...body.cardio, ...fresh].sort((a, b) => a.date.localeCompare(b.date));
  const health: HealthData = { rhr, ex, lastImport: now.toISOString() };
  let weights = body.weights;
  for (const w of p.weights) weights = upsertByDate(weights, w);
  return { body: { ...body, cardio, health, weights }, added: { days: p.rhr.length, exDays: p.ex.length, weights: p.weights.length, workouts: fresh.length } };
}
