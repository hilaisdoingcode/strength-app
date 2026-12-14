import { describe, expect, it } from 'vitest';
import { daysSinceMeasure, measureChanges, movingAverage, trendOver, upsertByDate } from './body';

describe('body weight', () => {
  const w = [
    { date: '2026-03-01', kg: 70 },
    { date: '2026-03-02', kg: 71 },
    { date: '2026-03-04', kg: 69 },
    { date: '2026-03-09', kg: 68 },
  ];
  it('7-day moving average uses the weigh-ins of the last 7 days', () => {
    expect(movingAverage(w).map((x) => x.kg)).toEqual([70, 70.5, 70, 68.5]);
  });
  it('one weigh-in per day: entering again replaces it', () => {
    const r = upsertByDate(w, { date: '2026-03-02', kg: 70.4 });
    expect(r).toHaveLength(4);
    expect(r[1].kg).toBe(70.4);
    expect(upsertByDate(w, { date: '2026-02-28', kg: 71 })[0].date).toBe('2026-02-28');
  });
  it('trend: change of the moving average, only with enough days', () => {
    // 3/9 average 68.5 vs. 3/2 average 70.5
    expect(trendOver(w, 7)).toBe(-2);
    expect(trendOver(w.slice(0, 2), 7)).toBeNull();
  });
});

describe('measurements', () => {
  const ms = [
    { date: '2026-03-01', values: { waist: 72, hips: 100 } },
    { date: '2026-03-08', values: { waist: 71.5, hips: 100.5 } },
    { date: '2026-03-15', values: { waist: 71, arm: 28 } },
  ];
  it('change since last and since start, per measurement', () => {
    const c = Object.fromEntries(measureChanges(ms).map((x) => [x.key, x]));
    expect(c.waist).toEqual({ key: 'waist', value: 71, sinceLast: -0.5, sinceStart: -1 });
    expect(c.hips).toEqual({ key: 'hips', value: 100.5, sinceLast: 0.5, sinceStart: 0.5 });
    expect(c.arm).toEqual({ key: 'arm', value: 28, sinceLast: undefined, sinceStart: undefined });
    expect(c.thigh).toEqual({ key: 'thigh' });
  });
  it('days since the last measurement', () => {
    expect(daysSinceMeasure([], '2026-03-20')).toBeNull();
    expect(daysSinceMeasure(ms, '2026-03-22')).toBe(7);
  });
});

import { fmtDate, fmtDayName, fmtShortDate } from './format';
describe('date format dd/mm/yyyy', () => {
  it('formats days and ISO times', () => {
    expect(fmtDate('2026-12-04')).toBe('04/12/2026');
    expect(fmtShortDate('2026-03-09')).toBe('09/03');
    expect(fmtDate(new Date(2026, 0, 31, 22, 30).toISOString())).toBe('31/01/2026');
    expect(fmtDayName('2026-12-14')).toMatch(/· 14\/12\/2026$/);
  });
});

import { activityWeightWeeks, describeActivityVsWeight } from './insights';
import { emptyBody } from '../data/db';
describe('activity vs weight', () => {
  it('pairs each completed week of exercise minutes with the change in the weight average', () => {
    const b = emptyBody();
    const today = '2026-12-14'; // Monday; weeks start on Sunday
    // 8 weeks back: 4 quiet weeks (60 min, weight flat), then 4 active weeks (200 min, -0.4 kg a week)
    let kg = 66;
    for (let w = 8; w >= 1; w--) {
      const start = addDaysT(today, -1 - 7 * w); // a Sunday
      const active = w <= 4;
      for (let d = 0; d < 7; d++) {
        b.health.ex!.push({ date: addDaysT(start, d), min: active ? 29 : 9 });
        b.weights.push({ date: addDaysT(start, d), kg: Math.round(kg * 100) / 100 });
        if (active) kg -= 0.4 / 7;
      }
    }
    const ws = activityWeightWeeks(b, 26, today);
    expect(ws.length).toBeGreaterThanOrEqual(6);
    const lines = describeActivityVsWeight(ws);
    expect(lines[0]).toContain('בשבועות עם יותר דקות פעילות, המשקל ירד יותר');
    expect(lines[1]).toContain('150 דקות ומעלה');
  });
  it('asks for more weeks when there are few', () => {
    expect(describeActivityVsWeight([])[0]).toContain('צריך לפחות 6 שבועות');
  });
});
function addDaysT(d: string, n: number) {
  const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
