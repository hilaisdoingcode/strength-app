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
