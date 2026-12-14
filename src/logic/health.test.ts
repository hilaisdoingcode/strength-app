import { describe, expect, it } from 'vitest';
import { mergeHealth, parseDateLoose, parseHealthText, workoutType } from './health';
import { emptyBody } from '../data/db';

describe('parseDateLoose', () => {
  it('reads the formats a Shortcut may produce', () => {
    expect(parseDateLoose('2026-12-14T07:05:00+02:00')!.toISOString()).toBe('2026-12-14T05:05:00.000Z');
    const a = parseDateLoose('14/12/2026, 23:05')!;
    expect([a.getDate(), a.getMonth(), a.getFullYear(), a.getHours(), a.getMinutes()]).toEqual([14, 11, 2026, 23, 5]);
    const b = parseDateLoose('Dec 14, 2026 at 11:05 PM')!;
    expect([b.getDate(), b.getMonth(), b.getHours()]).toEqual([14, 11, 23]);
    const c = parseDateLoose('14 בדצמבר 2026 בשעה 23:05')!;
    expect([c.getDate(), c.getMonth(), c.getHours(), c.getMinutes()]).toEqual([14, 11, 23, 5]);
    expect(parseDateLoose('3 במרץ 2026, 7:00')!.getMonth()).toBe(2);
    expect(parseDateLoose('nonsense')).toBeNull();
  });
});

describe('parseHealthText', () => {
  it('sums sleep per night (by wake-up day), merging overlaps from two sources', () => {
    const t = [
      'sleep;2026-12-13T23:30:00;2026-12-14T07:00:00;In Bed',
      'sleep;2026-12-14T01:00:00;2026-12-14T06:00:00;In Bed', // overlaps, must not double count
      'sleep;2026-12-14T23:00:00;2026-12-15T06:15:00;In Bed',
    ].join('\n');
    const p = parseHealthText(t);
    expect(p.sleep).toEqual([
      { date: '2026-12-14', hours: 7.5, bed: '23:30', wake: '07:00' },
      { date: '2026-12-15', hours: 7.3, bed: '23:00', wake: '06:15' },
    ]);
  });

  it('averages resting heart rate per day and reads values with units', () => {
    const p = parseHealthText('rhr;2026-12-14T08:00:00;2026-12-14T08:00:00;58 count/min\nrhr;2026-12-14T20:00:00;2026-12-14T20:00:00;60');
    expect(p.rhr).toEqual([{ date: '2026-12-14', bpm: 59 }]);
  });

  it('maps watch workouts, skips strength (logged in the app) and junk lines', () => {
    const p = parseHealthText(
      [
        'workout;2026-12-14T18:00:00;2026-12-14T18:45:00;210 kcal;Outdoor Walk',
        'workout;2026-12-13T10:00:00;2026-12-13T10:50:00;;פילאטיס',
        'workout;2026-12-12T10:00:00;2026-12-12T11:00:00;300 kcal;Traditional Strength Training',
        'hello world',
      ].join('\n'),
    );
    expect(p.workouts.map((w) => [w.date, w.type, w.minutes, w.kcal])).toEqual([
      ['2026-12-14', 'walk', 45, 210],
      ['2026-12-13', 'pilates', 50, undefined],
    ]);
    expect(p.skipped).toBe(2);
    expect(workoutType('Indoor Run')).toBe('run');
  });
});

describe('mergeHealth', () => {
  it('replaces re-imported days and never duplicates workouts', () => {
    const p = parseHealthText('sleep;2026-12-13T23:00:00;2026-12-14T07:00:00;In Bed\nworkout;2026-12-14T18:00:00;2026-12-14T18:45:00;;Walk');
    const body = { ...emptyBody(), cardio: [{ id: 'm1', date: '2026-12-10', type: 'walk' as const, minutes: 30 }] };
    const once = mergeHealth(body, p).body;
    const twice = mergeHealth(once, p);
    expect(twice.body.health.sleep).toHaveLength(1);
    expect(twice.body.cardio).toHaveLength(2);
    expect(twice.added.workouts).toBe(0);
    expect(twice.body.health.lastImport).toBeTruthy();
  });

  it('a hand-logged workout of the same day and type is kept instead of the import', () => {
    const p = parseHealthText('workout;2026-12-14T18:00:00;2026-12-14T18:45:00;;Walk');
    const body = { ...emptyBody(), cardio: [{ id: 'm1', date: '2026-12-14', type: 'walk' as const, minutes: 40 }] };
    expect(mergeHealth(body, p).body.cardio).toHaveLength(1);
  });
});
