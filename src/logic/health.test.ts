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
  it('ignores sleep lines (not used)', () => {
    const p = parseHealthText('sleep;2026-12-13T23:30:00;2026-12-14T07:00:00;In Bed');
    expect(p.skipped).toBe(1);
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

describe('exercise minutes', () => {
  it('sums the green-ring minutes per day, also when the Shortcut labels them rhr', () => {
    const p = parseHealthText(
      [
        'rhr;2026-12-14T08:27:03+02:00;2026-12-14T14:04:08+02:00;63', // a real resting HR line
        'rhr;2026-12-14T17:00:00+02:00;2026-12-14T17:01:00+02:00;1',
        'rhr;2026-12-14T17:01:00+02:00;2026-12-14T17:02:00+02:00;1',
        'rhr;2026-12-14T17:10:00+02:00;2026-12-14T17:22:00+02:00;12',
        'ex;2026-12-13T09:00:00+02:00;2026-12-13T09:01:00+02:00;60 s', // seconds
      ].join('\n'),
    );
    expect(p.rhr).toEqual([{ date: '2026-12-14', bpm: 63 }]);
    expect(p.ex).toEqual([
      { date: '2026-12-13', min: 1 },
      { date: '2026-12-14', min: 14 },
    ]);
  });
});

describe('mergeHealth', () => {
  it('replaces re-imported days and never duplicates workouts', () => {
    const p = parseHealthText('rhr;2026-12-14T08:00:00;2026-12-14T08:00:00;58\nworkout;2026-12-14T18:00:00;2026-12-14T18:45:00;;Walk');
    const body = { ...emptyBody(), cardio: [{ id: 'm1', date: '2026-12-10', type: 'walk' as const, minutes: 30 }] };
    const once = mergeHealth(body, p).body;
    const twice = mergeHealth(once, p);
    expect(twice.body.health.rhr).toHaveLength(1);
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

describe('resting HR is not mistaken for exercise', () => {
  it('a one-minute resting HR sample of 60 stays resting HR', () => {
    const p = parseHealthText('rhr;2026-12-14T08:00:00;2026-12-14T08:01:00;60');
    expect(p.rhr).toEqual([{ date: '2026-12-14', bpm: 60 }]);
    expect(p.ex).toEqual([]);
  });
});

describe('past weigh-ins', () => {
  it('reads weight lines in several date formats and replaces the same day', () => {
    const p = parseHealthText('weight;2026-10-11;64.4\nweight;5 Nov 2026;63.6 kg\nweight;nonsense;60\nweight;2026-10-12;5');
    expect(p.weights).toEqual([
      { date: '2026-10-11', kg: 64.4 },
      { date: '2026-11-05', kg: 63.6 },
    ]);
    expect(p.skipped).toBe(2);
    const body = { ...emptyBody(), weights: [{ date: '2026-10-11', kg: 70 }, { date: '2026-12-01', kg: 63 }] };
    const r = mergeHealth(body, p);
    expect(r.body.weights).toEqual([
      { date: '2026-10-11', kg: 64.4 },
      { date: '2026-11-05', kg: 63.6 },
      { date: '2026-12-01', kg: 63 },
    ]);
    expect(r.added.weights).toBe(2);
  });
});

describe('hand-fixed days', () => {
  it('an import never overwrites a value fixed by hand', () => {
    const body = { ...emptyBody(), health: { rhr: [{ date: '2026-12-14', bpm: 59, manual: true }], ex: [{ date: '2026-12-14', min: 45, manual: true }, { date: '2026-12-13', min: 10 }] } };
    const p = parseHealthText('rhr;2026-12-14T08:00:00;2026-12-14T20:00:00;66\nex;2026-12-14T00:00:00;2026-12-15T00:00:00;20\nex;2026-12-13T00:00:00;2026-12-14T00:00:00;30');
    const r = mergeHealth(body, p).body.health;
    expect(r.rhr).toEqual([{ date: '2026-12-14', bpm: 59, manual: true }]);
    expect(r.ex).toEqual([
      { date: '2026-12-13', min: 30 },
      { date: '2026-12-14', min: 45, manual: true },
    ]);
  });
});
