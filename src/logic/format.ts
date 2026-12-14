import type { BlockTarget, ExerciseDef } from '../types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function fmtNum(n: number): string {
  return String(round2(n));
}

export const KG = 'ק״ג';

export function fmtW(weight: number, perHand?: boolean): string {
  return `${fmtNum(weight)} ${KG}${perHand ? ' לכל יד' : ''}`;
}

/** Estimated one-rep max (Epley). */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export const PLATES = [20, 15, 10, 5, 2.5, 1.25];

/** Plates to load on each side of a barbell. Null if the weight is below the bar. */
export function platesPerSide(total: number, bar: number, plates: number[] = PLATES) {
  let rest = round2((total - bar) / 2);
  if (rest < 0) return null;
  const out: number[] = [];
  for (const p of plates) {
    while (rest >= p - 1e-9) {
      out.push(p);
      rest = round2(rest - p);
    }
  }
  return { plates: out, remainder: rest };
}

/** Drop weight for a complex set, rounded to the nearest increment. */
export function dropWeight(main: number, ratio: number, increment: number): number {
  return round2(Math.round((main * ratio) / increment) * increment);
}

export const BAND_LABEL: Record<string, string> = {
  thick: 'גומייה עבה',
  medium: 'גומייה בינונית',
  thin: 'גומייה דקה',
  none: 'בלי גומייה',
};

export function blockLabel(b: BlockTarget): string | undefined {
  return b.label ?? (b.band ? BAND_LABEL[b.band] : undefined);
}

/** "3 × 10 · 50 ק״ג" */
/** Bands and bodyweight (not pull-ups): only reps are tracked. */
export function noWeight(def: Pick<ExerciseDef, 'kind' | 'equipment'>): boolean {
  return def.kind !== 'pullup' && (def.equipment === 'band' || def.equipment === 'bodyweight');
}

export function repsUnit(def: Pick<ExerciseDef, 'perLeg' | 'perArm'>): string {
  return def.perLeg ? ' לכל רגל' : def.perArm ? ' לכל יד' : '';
}

export function targetText(def: ExerciseDef, b: BlockTarget): string {
  const reps = `${b.sets} × ${b.reps}${repsUnit(def)}`;
  if (noWeight(def)) return `${reps} חזרות`;
  if (def.kind === 'pullup' && def.equipment !== 'assisted') return `${reps} · ${blockLabel(b) ?? ''}`;
  if (def.equipment === 'assisted') return `${reps} · סיוע ${fmtW(b.weight)}`;
  return `${reps} · ${fmtW(b.weight, def.perHand)}`;
}

/** A date-only string ('2026-12-14') is read as local noon, so it never slips a day. */
export function asDate(s: string): Date {
  return /^\d{4}-\d\d-\d\d$/.test(s) ? new Date(`${s}T12:00:00`) : new Date(s);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** dd/mm/yyyy, for an ISO time or a 'yyyy-mm-dd' day. */
export function fmtDate(s: string): string {
  const d = asDate(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** dd/mm (chart ticks, where space is short). */
export function fmtShortDate(s: string): string {
  const d = asDate(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** "יום שני · 14/12/2026" */
export function fmtDayName(s: string): string {
  return `${asDate(s).toLocaleDateString('he-IL', { weekday: 'long' })} · ${fmtDate(s)}`;
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'קל מאוד מאוד',
  2: 'קל',
  3: 'מאתגר אבל נוח',
  4: 'קשה מאוד, קרוב לכשל',
  5: 'כשל, כנראה פוספסו חזרות',
};
