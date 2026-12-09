/**
 * Menstrual-cycle awareness: average cycle length, current phase and the protected window
 * (~7 days before the predicted period + days 1–5 of the period).
 * Dates are local calendar days, 'YYYY-MM-DD'.
 */

export const DEFAULT_CYCLE = 28;
export const PERIOD_DAYS = 5;
export const PRE_DAYS = 7;
/** Intervals outside this range are probably a missed entry, so they are ignored. */
const MIN_CYCLE = 18;
const MAX_CYCLE = 45;
/** How many recent cycles the average uses. */
const RECENT = 6;

export type CyclePhase = 'period' | 'follicular' | 'luteal' | 'pre' | 'late';

export interface CycleInfo {
  /** Day of the cycle, 1 = first day of the period. */
  day: number;
  length: number;
  phase: CyclePhase;
  protected: boolean;
  /** Days until the predicted next period (0 or less = due / late). */
  daysToNext: number;
  nextDate: string;
  lastStart: string;
}

/** Local calendar date 'YYYY-MM-DD'. */
export function toDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const dayNum = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

export function daysBetween(a: string, b: string): number {
  return dayNum(b) - dayNum(a);
}

export function addDays(s: string, n: number): string {
  const d = new Date((dayNum(s) + n) * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Sorted, de-duplicated period start dates. */
export function normalizePeriods(periods: string[]): string[] {
  return [...new Set(periods.map((p) => p.slice(0, 10)))].sort();
}

export function averageCycleLength(periods: string[]): number {
  const p = normalizePeriods(periods);
  const gaps: number[] = [];
  for (let i = 1; i < p.length; i++) {
    const g = daysBetween(p[i - 1], p[i]);
    if (g >= MIN_CYCLE && g <= MAX_CYCLE) gaps.push(g);
  }
  if (!gaps.length) return DEFAULT_CYCLE;
  const recent = gaps.slice(-RECENT);
  return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
}

/** Where in the cycle a given day falls, using only periods that started on or before it. */
export function cycleOn(periods: string[], date: string): CycleInfo | null {
  const known = normalizePeriods(periods).filter((p) => p <= date.slice(0, 10));
  if (!known.length) return null;
  const lastStart = known[known.length - 1];
  const length = averageCycleLength(known);
  const day = daysBetween(lastStart, date) + 1;
  const daysToNext = length - day + 1;
  const nextDate = addDays(lastStart, length);

  let phase: CyclePhase;
  if (day <= PERIOD_DAYS) phase = 'period';
  else if (daysToNext <= 0) phase = 'late';
  else if (daysToNext <= PRE_DAYS) phase = 'pre';
  else if (day <= length - 14) phase = 'follicular';
  else phase = 'luteal';

  // An old entry with nothing since (e.g. two months ago) says nothing about today.
  if (day > length + 14) return null;

  return { day, length, phase, protected: phase === 'period' || phase === 'pre' || phase === 'late', daysToNext, nextDate, lastStart };
}

export const PHASE_LABEL: Record<CyclePhase, string> = {
  period: 'מחזור',
  follicular: 'אחרי המחזור',
  luteal: 'אמצע-סוף המחזור',
  pre: 'שבוע לפני מחזור',
  late: 'המחזור צפוי בימים אלה',
};

/** A soft, one-line note for the home screen and the workout. */
export function phaseNote(c: CycleInfo): string {
  switch (c.phase) {
    case 'period':
      return `יום ${c.day} למחזור. מותר להוריד הילוך, ותוצאה חלשה היום לא תוריד משקל.`;
    case 'pre':
      return 'שבוע לפני מחזור: ביצועים נמוכים יותר הם טבעיים, ותוצאה חלשה לא תוריד משקל.';
    case 'late':
      return 'המחזור צפוי בימים אלה. אם הוא התחיל, אפשר לסמן אותו.';
    case 'follicular':
      return `יום ${c.day} למחזור. הרבה פעמים זה זמן טוב להתקדם 💪`;
    case 'luteal':
      return `יום ${c.day} למחזור.`;
  }
}
