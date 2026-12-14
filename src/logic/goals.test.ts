import { describe, expect, it } from 'vitest';
import { progressOf, strengthThisWeek, goalRows } from './goals';
import { emptyBody } from '../data/db';
import type { Session } from '../types';

describe('goals', () => {
  it('measures progress in both directions', () => {
    expect(progressOf(62, 61, 58)).toEqual({ pct: 0.25, reached: false });
    expect(progressOf(62, 57.8, 58)).toEqual({ pct: 1, reached: true });
    expect(progressOf(60, 70, 80)).toEqual({ pct: 0.5, reached: false });
    expect(progressOf(62, 63, 58).pct).toBe(0);
  });

  it('counts strength workouts from Sunday', () => {
    const s = (d: string) => ({ startedAt: `${d}T10:00:00` }) as Session;
    // 2026-12-14 is a Monday; the week started on Sunday 12-13
    expect(strengthThisWeek([s('2026-12-12'), s('2026-12-13'), s('2026-12-14')], '2026-12-14')).toBe(2);
  });

  it('builds rows for weight and the weekly target', () => {
    const body = { ...emptyBody(), weights: [{ date: '2026-12-14', kg: 61 }] };
    const rows = goalRows(
      { body, sessions: [], program: { exercises: {}, workouts: [] } as never, meta: { goals: { weight: { target: 58, start: 62 }, perWeek: 3 } } as never },
      '2026-12-14',
    );
    expect(rows.map((r) => [r.id, Math.round(r.pct * 100), r.status])).toEqual([
      ['weight', 25, 'נשארו 3 ק״ג'],
      ['perWeek', 0, 'עוד 3 עד סוף השבוע (שבת)'],
    ]);
  });
});
