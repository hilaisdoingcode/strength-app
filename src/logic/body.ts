import type { Body, CardioType, MeasureKey, Measurement } from '../types';
import { addDays, daysBetween } from './cycle';

export const MEASURES: { key: MeasureKey; label: string }[] = [
  { key: 'waist', label: 'מותניים' },
  { key: 'hips', label: 'ישבן (נקודה רחבה)' },
  { key: 'thigh', label: 'ירך' },
  { key: 'belly', label: 'בטן בגובה הטבור' },
  { key: 'arm', label: 'זרוע' },
];

export const CARDIO_TYPES: { value: CardioType; label: string; icon: string }[] = [
  { value: 'walk', label: 'הליכה', icon: '🚶‍♀️' },
  { value: 'pilates', label: 'פילאטיס', icon: '🧘‍♀️' },
  { value: 'run', label: 'ריצה', icon: '🏃‍♀️' },
  { value: 'bike', label: 'אופניים', icon: '🚴‍♀️' },
  { value: 'elliptical', label: 'אליפטי', icon: '〰️' },
  { value: 'stairs', label: 'מדרגות', icon: '🪜' },
  { value: 'swim', label: 'שחייה', icon: '🏊‍♀️' },
  { value: 'class', label: 'שיעור', icon: '💃' },
  { value: 'other', label: 'אחר', icon: '✨' },
];

/** Pilates is logged here too, but it is not cardio (for the cardio-minutes tip). */
export const isCardio = (t: CardioType) => t !== 'pilates';

export const cardioLabel = (t: CardioType) => CARDIO_TYPES.find((c) => c.value === t) ?? CARDIO_TYPES[CARDIO_TYPES.length - 1];

/** Insert or replace the entry for a date, keeping the list sorted. */
export function upsertByDate<T extends { date: string }>(list: T[], item: T): T[] {
  return [...list.filter((x) => x.date !== item.date), item].sort((a, b) => a.date.localeCompare(b.date));
}

/** 7-day moving average: for each weigh-in, the average of the weigh-ins in the 7 days ending that day. */
export function movingAverage(weights: Body['weights'], days = 7): { date: string; kg: number }[] {
  const w = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  return w.map((p) => {
    const from = addDays(p.date, -(days - 1));
    const win = w.filter((x) => x.date >= from && x.date <= p.date);
    return { date: p.date, kg: Math.round((win.reduce((a, b) => a + b.kg, 0) / win.length) * 10) / 10 };
  });
}

/** Change in the moving average over roughly the last `days` days (null if not enough data). */
export function trendOver(weights: Body['weights'], days: number): number | null {
  const ma = movingAverage(weights);
  if (ma.length < 2) return null;
  const last = ma[ma.length - 1];
  const from = addDays(last.date, -days);
  const base = [...ma].reverse().find((x) => x.date <= from) ?? null;
  if (!base || daysBetween(base.date, last.date) < Math.min(days, 7)) return null;
  return Math.round((last.kg - base.kg) * 10) / 10;
}

export interface MeasureChange {
  key: MeasureKey;
  value?: number;
  sinceLast?: number;
  sinceStart?: number;
}

/** For each measurement: latest value, change since the previous one and since the first one. */
export function measureChanges(ms: Measurement[]): MeasureChange[] {
  const sorted = [...ms].sort((a, b) => a.date.localeCompare(b.date));
  return MEASURES.map(({ key }) => {
    const vals = sorted.filter((m) => m.values[key] != null).map((m) => m.values[key]!);
    if (!vals.length) return { key };
    const r = (n: number) => Math.round(n * 10) / 10;
    const value = vals[vals.length - 1];
    return {
      key,
      value,
      sinceLast: vals.length > 1 ? r(value - vals[vals.length - 2]) : undefined,
      sinceStart: vals.length > 1 ? r(value - vals[0]) : undefined,
    };
  });
}

/** Days since the last measurement, or null if never measured. */
export function daysSinceMeasure(ms: Measurement[], today: string): number | null {
  if (!ms.length) return null;
  const last = ms.reduce((a, b) => (a.date > b.date ? a : b));
  return daysBetween(last.date, today);
}
