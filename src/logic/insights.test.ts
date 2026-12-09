import { describe, expect, it } from 'vitest';
import type { Session } from '../types';
import { seedProgram } from '../data/program';
import { describeRelation, exerciseSeries, gluteStrength, pearson, relate, slotSeries, valueAt, weekStart, weeklyVolume } from './insights';

const program = seedProgram();
const slot = (id: string) => program.workouts.flatMap((w) => w.slots).find((s) => s.id === id)!;

let n = 0;
function session(date: string, logs: { slotId: string; exerciseId: string; weight: number; reps: number; sets?: number }[], prot = false): Session {
  return {
    id: `s${n++}`,
    workoutId: 'A',
    startedAt: `${date}T10:00:00`,
    protected: prot,
    openSlot: null,
    exercises: logs.map((l) => ({
      slotId: l.slotId,
      exerciseId: l.exerciseId,
      status: 'done',
      difficulty: 2,
      targets: [],
      sets: Array.from({ length: l.sets ?? 3 }, (_, i) => ({ id: `m${i}`, kind: 'work' as const, blockId: 'main', weight: l.weight, reps: l.reps, done: true })),
    })),
  };
}

describe('exercise series', () => {
  it('heaviest weight and e1RM per session, protected sessions flagged', () => {
    const ss = [
      session('2026-03-01', [{ slotId: 'a-rdl', exerciseId: 'rdl-barbell', weight: 52.5, reps: 10 }]),
      session('2026-03-08', [{ slotId: 'a-rdl', exerciseId: 'rdl-barbell', weight: 55, reps: 9 }], true),
    ];
    const r = exerciseSeries(ss, 'rdl-barbell');
    expect(r.weight).toEqual([{ date: '2026-03-01', v: 52.5, hi: false }, { date: '2026-03-08', v: 55, hi: true }]);
    expect(r.e1rm[0].v).toBe(70);
  });

  it('slot series normalizes alternatives to the primary with the factor', () => {
    const ss = [
      session('2026-03-01', [{ slotId: 'a-rdl', exerciseId: 'rdl-barbell', weight: 60, reps: 10 }]), // e1RM 80
      session('2026-03-08', [{ slotId: 'a-rdl', exerciseId: 'rdl-db', weight: 24, reps: 10 }]), // 32 / 0.4 = 80
    ];
    expect(slotSeries(program, slot('a-rdl'), ss).map((p) => p.v)).toEqual([80, 80]);
  });
});

describe('weekly volume', () => {
  it('weeks start on Sunday', () => {
    expect(weekStart('2026-03-04')).toBe('2026-03-01'); // Wednesday → Sunday
    expect(weekStart('2026-03-01')).toBe('2026-03-01');
  });

  it('sums sets × reps × weight per muscle, both hands for dumbbells, empty weeks are 0', () => {
    const ss = [
      session('2026-03-02', [
        { slotId: 'a-rdl', exerciseId: 'rdl-barbell', weight: 50, reps: 10 }, // 1500, glutes+back+hamstrings
        { slotId: 'b-shoulder', exerciseId: 'shoulder-db', weight: 7, reps: 10 }, // 7×2×10×3 = 420, shoulders
      ]),
    ];
    const g = weeklyVolume({ program, sessions: ss }, 'glutes', 3, '2026-03-16');
    expect(g).toEqual([{ date: '2026-03-01', v: 1500 }, { date: '2026-03-08', v: 0 }, { date: '2026-03-15', v: 0 }]);
    expect(weeklyVolume({ program, sessions: ss }, 'all', 3, '2026-03-16')[0].v).toBe(1920);
    expect(weeklyVolume({ program, sessions: ss }, 'shoulders', 3, '2026-03-16')[0].v).toBe(420);
  });
});

describe('glute strength', () => {
  it('appears once every glute slot that was ever done has a value, then sums the latest values', () => {
    const p = { ...program, workouts: [{ ...program.workouts[0], slots: program.workouts[0].slots.filter((s) => s.id === 'a-hip' || s.id === 'a-rdl') }] };
    const ss = [
      session('2026-03-01', [{ slotId: 'a-hip', exerciseId: 'hip-machine', weight: 90, reps: 10 }]), // 120
      session('2026-03-03', [{ slotId: 'a-rdl', exerciseId: 'rdl-barbell', weight: 60, reps: 10 }]), // 80
      session('2026-03-08', [{ slotId: 'a-hip', exerciseId: 'hip-machine', weight: 96, reps: 10 }]), // 128
    ];
    expect(gluteStrength(p, ss)).toEqual([{ date: '2026-03-03', v: 200 }, { date: '2026-03-08', v: 208 }]);
    // The full program has more glute slots, never done here: they don't block the chart.
    expect(gluteStrength(program, ss)).toEqual([{ date: '2026-03-03', v: 200 }, { date: '2026-03-08', v: 208 }]);
  });
});

describe('relationships', () => {
  it('valueAt takes the latest point on or before the date, within 14 days', () => {
    const s = [{ date: '2026-03-01', v: 1 }, { date: '2026-03-10', v: 2 }];
    expect(valueAt(s, '2026-03-09')).toBe(1);
    expect(valueAt(s, '2026-03-10')).toBe(2);
    expect(valueAt(s, '2026-02-28')).toBeNull();
    expect(valueAt(s, '2026-04-01')).toBeNull();
  });

  it('pearson correlation', () => {
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
  });

  it('no summary before 6 shared points; a clear sentence after', () => {
    const a = Array.from({ length: 8 }, (_, i) => ({ date: `2026-03-0${i + 1}`, v: 100 + i }));
    const b = a.slice(0, 5).map((p) => ({ date: p.date, v: 70 - (p.v - 100) * 0.5 }));
    expect(relate(a, b)).toEqual({ n: 5, r: null });
    expect(describeRelation('הכוח', 'מותניים', relate(a, b))).toContain('לפחות 6');
    const b2 = a.map((p) => ({ date: p.date, v: 70 - (p.v - 100) * 0.5 }));
    const rel = relate(a, b2);
    expect(rel.r).toBeCloseTo(-1);
    expect(describeRelation('הכוח', 'מותניים', rel)).toBe('קשר די ברור: כשהכוח עולה, יש נטייה לירידה במותניים.');
  });
});
