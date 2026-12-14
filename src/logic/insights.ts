/** Data for the progress charts and the "connections" screen. */
import type { AppData, Body, ExerciseDef, MeasureKey, Muscle, Program, Session, SlotDef } from '../types';
import { factorFor } from './calibration';
import { addDays, daysBetween, toDay } from './cycle';
import { modeFor } from './progression';
import { movingAverage } from './body';
import { statsOf, workingSets } from './records';

export interface Pt {
  date: string;
  v: number;
  /** Cycle-protected session. */
  hi?: boolean;
}

const dayOf = (s: Session) => toDay(new Date(s.startedAt));

/** Is this exercise tracked by weight (not bands / bodyweight / assistance)? */
export const chartable = (def: ExerciseDef) => def.kind !== 'free' && modeFor(def) === 'load';

/** Per session: heaviest working weight and best estimated 1RM of one exercise. */
export function exerciseSeries(sessions: Session[], exerciseId: string): { weight: Pt[]; e1rm: Pt[] } {
  const weight: Pt[] = [];
  const e1rm: Pt[] = [];
  for (const s of sessions) {
    const log = s.exercises.find((e) => e.exerciseId === exerciseId && e.status === 'done');
    if (!log || !workingSets(log).length) continue;
    const st = statsOf(log);
    if (st.maxWeight <= 0) continue;
    weight.push({ date: dayOf(s), v: st.maxWeight, hi: s.protected });
    e1rm.push({ date: dayOf(s), v: Math.round(st.maxE1rm * 10) / 10, hi: s.protected });
  }
  return { weight, e1rm };
}

/**
 * The whole slot over time, whatever version was done: each session's e1RM divided by that
 * version's factor, so it is in "primary exercise" units.
 */
export function slotSeries(program: Program, slot: SlotDef, sessions: Session[]): Pt[] {
  const out: Pt[] = [];
  for (const s of sessions) {
    const log = s.exercises.find((e) => e.slotId === slot.id && e.status === 'done');
    if (!log) continue;
    const def = program.exercises[log.exerciseId];
    if (!def || !chartable(def)) continue;
    const st = statsOf(log);
    if (st.maxE1rm <= 0) continue;
    const f = log.exerciseId === slot.variants[0] ? 1 : factorFor(slot, log.exerciseId, program);
    out.push({ date: dayOf(s), v: Math.round((st.maxE1rm / f) * 10) / 10, hi: s.protected });
  }
  return out;
}

/** Sunday that starts the week of this date (the Israeli week). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(date, -dow);
}

const musclesOf = (program: Program, def: ExerciseDef, slotId: string): Muscle[] => {
  if (def.muscles.length) return def.muscles;
  const slot = program.workouts.flatMap((w) => w.slots).find((s) => s.id === slotId);
  return (slot && program.exercises[slot.variants[0]]?.muscles) || [];
};

/** Volume of one logged exercise: sets × reps × weight (both hands / both parts counted). */
function volumeOf(def: ExerciseDef, log: Session['exercises'][number]): number {
  if (def.kind === 'free') {
    return (log.free ?? []).reduce((a, f) => a + f.sets.filter((x) => x.done).reduce((b, x) => b + x.weight * x.reps, 0), 0);
  }
  if (modeFor(def) !== 'load') return 0;
  const hands = def.perHand ? 2 : 1;
  return workingSets(log).reduce((a, x) => a + x.weight * hands * (x.reps + (x.reps2 ?? 0)), 0);
}

/** Weekly training volume for a muscle group (or all), oldest week first, including empty weeks. */
export function weeklyVolume(data: Pick<AppData, 'program' | 'sessions'>, muscle: Muscle | 'all', weeks: number, today = toDay()): Pt[] {
  const last = weekStart(today);
  const map = new Map<string, number>();
  for (let i = weeks - 1; i >= 0; i--) map.set(addDays(last, -7 * i), 0);
  for (const s of data.sessions) {
    const wk = weekStart(dayOf(s));
    if (!map.has(wk)) continue;
    for (const log of s.exercises) {
      if (log.status !== 'done') continue;
      const def = data.program.exercises[log.exerciseId];
      if (!def) continue;
      if (muscle !== 'all' && !musclesOf(data.program, def, log.slotId).includes(muscle)) continue;
      map.set(wk, map.get(wk)! + volumeOf(def, log));
    }
  }
  return [...map].map(([date, v]) => ({ date, v: Math.round(v) }));
}

/**
 * Glute strength: the sum over glute slots of each slot's latest normalized e1RM.
 * Only slots that were ever done count (one never done would block the chart), and a point is
 * added after each session once all of those have a value, so the sum doesn't jump.
 */
export function gluteStrength(program: Program, sessions: Session[]): Pt[] {
  const slots = program.workouts
    .flatMap((w) => w.slots)
    .filter((s) => {
      const d = program.exercises[s.variants[0]];
      return d && d.muscles.includes('glutes') && chartable(d);
    });
  const series = new Map(slots.map((s) => [s.id, slotSeries(program, s, sessions)]).filter(([, pts]) => (pts as Pt[]).length > 0) as [string, Pt[]][]);
  const latest = new Map<string, number>();
  const out: Pt[] = [];
  for (const s of sessions) {
    const date = dayOf(s);
    let touched = false;
    for (const [id, pts] of series) {
      const p = pts.find((x) => x.date === date);
      if (p) {
        latest.set(id, p.v);
        touched = true;
      }
    }
    if (!touched || latest.size < series.size) continue;
    const v = Math.round([...latest.values()].reduce((a, b) => a + b, 0));
    if (out.length && out[out.length - 1].date === date) out[out.length - 1].v = v;
    else out.push({ date, v });
  }
  return out;
}

export function measureSeries(body: Body, key: MeasureKey): Pt[] {
  return body.measurements.filter((m) => m.values[key] != null).map((m) => ({ date: m.date, v: m.values[key]! }));
}

export function weightTrendSeries(body: Body): Pt[] {
  return movingAverage(body.weights).map((x) => ({ date: x.date, v: x.kg }));
}

/** Value of a series on a date: the latest point on or before it (within maxGap days). */
export function valueAt(series: Pt[], date: string, maxGap = 14): number | null {
  let best: Pt | null = null;
  for (const p of series) if (p.date <= date) best = p;
  if (!best || daysBetween(best.date, date) > maxGap) return null;
  return best.v;
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

export const MIN_POINTS = 6;

/** Pair each point of B (usually the sparse one, e.g. weekly measurements) with A's value at that date. */
export function relate(a: Pt[], b: Pt[]): { n: number; r: number | null } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of b) {
    const v = valueAt(a, p.date);
    if (v == null) continue;
    xs.push(v);
    ys.push(p.v);
  }
  return { n: xs.length, r: xs.length >= MIN_POINTS ? pearson(xs, ys) : null };
}

/** Plain-Hebrew sentence about a relationship. nameA with ה ("הכוח"), nameB without ("מותניים"). */
export function describeRelation(nameA: string, nameB: string, rel: { n: number; r: number | null }): string {
  if (rel.n < MIN_POINTS) {
    return `צריך לפחות ${MIN_POINTS} נקודות משותפות כדי לראות מגמה (יש ${rel.n} כרגע).`;
  }
  const r = rel.r;
  if (r == null || Math.abs(r) < 0.3) return `כרגע לא רואים קשר ברור בין ${nameA} ל${nameB}.`;
  const strength = Math.abs(r) >= 0.6 ? 'קשר די ברור' : 'קשר מתון';
  return `${strength}: כש${nameA} עולה, יש נטייה ל${r > 0 ? 'עלייה' : 'ירידה'} ב${nameB}.`;
}

/** Resting heart rate per day. */
export function rhrSeries(body: Body): Pt[] {
  return body.health.rhr.map((r) => ({ date: r.date, v: r.bpm }));
}

/** Resting heart rate in the protected days (the week before and during the period) vs the rest. */
export function rhrByCycle(rhr: Pt[], bands: { from: string; to: string }[]): { inside: number; outside: number; nIn: number; nOut: number } | null {
  const inBand = (d: string) => bands.some((b) => d >= b.from && d <= b.to);
  const a = rhr.filter((p) => inBand(p.date)).map((p) => p.v);
  const b = rhr.filter((p) => !inBand(p.date)).map((p) => p.v);
  if (a.length < 3 || b.length < 3) return null;
  const mean = (xs: number[]) => Math.round((xs.reduce((x, y) => x + y, 0) / xs.length) * 10) / 10;
  return { inside: mean(a), outside: mean(b), nIn: a.length, nOut: b.length };
}

/** Apple Exercise Time per week (Sunday-based weeks), for the last n weeks. */
export function weeklyExercise(body: Body, weeks: number, today = toDay()): Pt[] {
  const last = weekStart(today);
  const map = new Map<string, number>();
  for (let i = weeks - 1; i >= 0; i--) map.set(addDays(last, -7 * i), 0);
  for (const e of body.health.ex ?? []) {
    const wk = weekStart(e.date);
    if (map.has(wk)) map.set(wk, map.get(wk)! + e.min);
  }
  return [...map.entries()].map(([date, v]) => ({ date, v }));
}

export interface ActivityWeek {
  week: string;
  min: number;
  /** Change in the 7-day weight average across that week (kg). */
  change: number;
}

/** Completed weeks that have both watch activity and weigh-ins at both ends. */
export function activityWeightWeeks(body: Body, weeks = 26, today = toDay()): ActivityWeek[] {
  const ex = body.health.ex ?? [];
  const ma = weightTrendSeries(body);
  const out: ActivityWeek[] = [];
  for (const p of weeklyExercise(body, weeks, today).slice(0, -1)) {
    const end = addDays(p.date, 7);
    if (!ex.some((e) => e.date >= p.date && e.date < end)) continue;
    const a = valueAt(ma, p.date, 4);
    const b = valueAt(ma, end, 4);
    if (a == null || b == null) continue;
    out.push({ week: p.date, min: p.v, change: Math.round((b - a) * 100) / 100 });
  }
  return out;
}

export function describeActivityVsWeight(ws: ActivityWeek[]): string[] {
  if (ws.length < MIN_POINTS) {
    return [`צריך לפחות ${MIN_POINTS} שבועות שלמים עם דקות פעילות ושקילות (יש ${ws.length} כרגע).`];
  }
  const lines: string[] = [];
  const r = pearson(ws.map((w) => w.min), ws.map((w) => w.change));
  if (r == null || Math.abs(r) < 0.3) lines.push('כרגע לא רואים קשר ברור בין כמות הפעילות בשבוע לשינוי במשקל.');
  else if (r < 0) lines.push(`${Math.abs(r) >= 0.6 ? 'קשר די ברור' : 'קשר מתון'}: בשבועות עם יותר דקות פעילות, המשקל ירד יותר.`);
  else lines.push(`${Math.abs(r) >= 0.6 ? 'קשר די ברור' : 'קשר מתון'}, והפוך מהצפוי: בשבועות עם יותר פעילות המשקל ירד פחות. זה יכול לקרות כשהתיאבון עולה, או כשהשרירים אוגרים מים אחרי מאמץ.`);
  const hi = ws.filter((w) => w.min >= 150);
  const lo = ws.filter((w) => w.min < 150);
  if (hi.length >= 2 && lo.length >= 2) {
    const mean = (xs: ActivityWeek[]) => xs.reduce((a, w) => a + w.change, 0) / xs.length;
    const f = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 10) / 10)}`;
    lines.push(`בממוצע: בשבועות עם 150 דקות ומעלה המשקל השתנה ב-${f(mean(hi))} ק״ג, ובשבועות עם פחות ב-${f(mean(lo))} ק״ג.`);
  }
  return lines;
}

const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Average logged calories per week (0 when nothing was logged), for the last n weeks. */
export function weeklyIntake(body: Body, weeks: number, today = toDay()): Pt[] {
  const last = weekStart(today);
  const out: Pt[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const wk = addDays(last, -7 * i);
    const end = addDays(wk, 7);
    const ks = body.intake.filter((x) => x.date >= wk && x.date < end && x.kcal != null).map((x) => x.kcal!);
    out.push({ date: wk, v: ks.length ? Math.round(meanOf(ks)) : 0 });
  }
  return out;
}

export interface IntakeWeek {
  week: string;
  kcal: number;
  change: number;
}

/** Completed weeks with at least 4 logged days and weigh-ins at both ends. */
export function intakeWeightWeeks(body: Body, weeks = 26, today = toDay()): IntakeWeek[] {
  const ma = weightTrendSeries(body);
  const out: IntakeWeek[] = [];
  for (const p of weeklyIntake(body, weeks, today).slice(0, -1)) {
    const end = addDays(p.date, 7);
    const n = body.intake.filter((x) => x.date >= p.date && x.date < end && x.kcal != null).length;
    if (n < 4) continue;
    const a = valueAt(ma, p.date, 4);
    const b = valueAt(ma, end, 4);
    if (a == null || b == null) continue;
    out.push({ week: p.date, kcal: p.v, change: Math.round((b - a) * 100) / 100 });
  }
  return out;
}

export function describeIntakeVsWeight(ws: IntakeWeek[]): string {
  if (ws.length < MIN_POINTS) return `צריך לפחות ${MIN_POINTS} שבועות עם 4 ימי רישום ומעלה ושקילות (יש ${ws.length} כרגע).`;
  const r = pearson(ws.map((w) => w.kcal), ws.map((w) => w.change));
  if (r == null || Math.abs(r) < 0.3) return 'כרגע לא רואים קשר ברור בין הקלוריות בשבוע לשינוי במשקל. לפעמים מים ומחזור מסתירים את המגמה, ושווה לחכות לעוד שבועות.';
  const strength = Math.abs(r) >= 0.6 ? 'קשר די ברור' : 'קשר מתון';
  return r > 0
    ? `${strength}: בשבועות שאכלת יותר, המשקל עלה יותר (או ירד פחות).`
    : `${strength}, והפוך מהצפוי: בשבועות שאכלת יותר המשקל דווקא ירד יותר. ייתכן שאלה שבועות עם יותר פעילות.`;
}

/**
 * Rough maintenance estimate from the last 28 days: average logged calories, corrected by the change
 * in the weight trend (about 7700 kcal per kg). Only with at least 14 logged days. Not a target.
 */
export function maintenanceEstimate(body: Body, today = toDay()): { kcal: number; days: number; change: number } | null {
  const from = addDays(today, -28);
  const ks = body.intake.filter((x) => x.date > from && x.kcal != null).map((x) => x.kcal!);
  if (ks.length < 14) return null;
  const ma = weightTrendSeries(body);
  const a = valueAt(ma, from, 7);
  const b = valueAt(ma, today, 7);
  if (a == null || b == null) return null;
  const change = Math.round((b - a) * 10) / 10;
  const est = Math.round((meanOf(ks) - (change * 7700) / 28) / 50) * 50;
  if (est < 1000 || est > 4000) return null;
  return { kcal: est, days: ks.length, change };
}

/** Weekend (Friday–Saturday) vs weekday calories over the last 8 weeks. */
export function weekendEffect(body: Body, today = toDay()): { weekend: number; weekday: number } | null {
  const from = addDays(today, -56);
  const rows = body.intake.filter((x) => x.date > from && x.kcal != null);
  const dow = (d: string) => new Date(`${d}T12:00:00`).getDay();
  const we = rows.filter((x) => dow(x.date) >= 5).map((x) => x.kcal!);
  const wd = rows.filter((x) => dow(x.date) < 5).map((x) => x.kcal!);
  if (we.length < 3 || wd.length < 6) return null;
  return { weekend: Math.round(meanOf(we)), weekday: Math.round(meanOf(wd)) };
}
