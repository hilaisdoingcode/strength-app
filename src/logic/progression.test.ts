import { describe, expect, it } from 'vitest';
import type { BlockTarget, SetLog } from '../types';
import {
  evaluateBlock,
  evaluateExercise,
  reductionSteps,
  repRangeFor,
  type BlockOptions,
  type PerformedSet,
} from './progression';
import { dropWeight, platesPerSide } from './format';

const block = (p: Partial<BlockTarget> = {}): BlockTarget => ({
  id: 'main',
  sets: 3,
  reps: 10,
  weight: 50,
  repMin: 8,
  repMax: 12,
  failStreak: 0,
  ...p,
});

const sets = (n: number, weight: number, ...reps: number[]): PerformedSet[] =>
  Array.from({ length: n }, (_, i) => ({ weight, reps: reps[i] ?? reps[reps.length - 1] }));

const load: BlockOptions = { increment: 2.5, mode: 'load', protectedSession: false };
const prot: BlockOptions = { ...load, protectedSession: true };

describe('default rep ranges', () => {
  it('maps prescribed reps to ranges', () => {
    expect(repRangeFor(5)).toEqual([5, 8]);
    expect(repRangeFor(8)).toEqual([8, 12]);
    expect(repRangeFor(10)).toEqual([8, 12]);
    expect(repRangeFor(12)).toEqual([10, 15]);
    expect(repRangeFor(15)).toEqual([12, 20]);
  });
});

describe('top of range reached', () => {
  const t = block({ reps: 12 });
  it('difficulty 1: weight up, keep the high reps', () => {
    const o = evaluateBlock(t, sets(3, 50, 12), 1, load);
    expect(o.next).toMatchObject({ weight: 52.5, reps: 12, failStreak: 0 });
  });
  it('difficulty 2: weight up, reps reset to the bottom', () => {
    const o = evaluateBlock(t, sets(3, 50, 12), 2, load);
    expect(o.next).toMatchObject({ weight: 52.5, reps: 8 });
    expect(o.reason).toContain('12 חזרות בקושי 2');
    expect(o.reason).toContain('52.5');
  });
  it('difficulty 3: weight up, reps reset to the bottom', () => {
    const o = evaluateBlock(t, sets(3, 50, 12, 13, 12), 3, load);
    expect(o.next).toMatchObject({ weight: 52.5, reps: 8 });
  });
  it('not every set at the top does not count as top', () => {
    const o = evaluateBlock(t, sets(3, 50, 12, 12, 12).map((s, i) => (i === 2 ? { ...s, reps: 11 } : s)), 2, {
      ...load,
    });
    // 11 < target 12 -> missed
    expect(o.next).toMatchObject({ weight: 50, reps: 12, failStreak: 1 });
  });
  it('uses the dumbbell increment', () => {
    const o = evaluateBlock(block({ weight: 12, reps: 12 }), sets(3, 12, 12), 2, { ...load, increment: 1 });
    expect(o.next.weight).toBe(13);
  });
});

describe('completed the target, below the top', () => {
  it('difficulty 1: +2 reps, same weight', () => {
    const o = evaluateBlock(block(), sets(3, 50, 10), 1, load);
    expect(o.next).toMatchObject({ weight: 50, reps: 12 });
  });
  it('difficulty 2: +1 rep', () => {
    const o = evaluateBlock(block(), sets(3, 50, 10), 2, load);
    expect(o.next).toMatchObject({ weight: 50, reps: 11 });
    expect(o.reason).toContain('11 חזרות');
  });
  it('difficulty 3: +1 rep', () => {
    expect(evaluateBlock(block(), sets(3, 50, 10), 3, load).next.reps).toBe(11);
  });
  it('is capped at the top of the range', () => {
    expect(evaluateBlock(block({ reps: 11 }), sets(3, 50, 11), 1, load).next.reps).toBe(12);
  });
  it('builds on the lowest set when more reps were done', () => {
    expect(evaluateBlock(block(), sets(3, 50, 11, 11, 10), 2, load).next.reps).toBe(11);
    expect(evaluateBlock(block(), sets(3, 50, 11, 11, 11), 2, load).next.reps).toBe(12);
  });
  it('resets a fail streak', () => {
    expect(evaluateBlock(block({ failStreak: 1 }), sets(3, 50, 10), 2, load).next.failStreak).toBe(0);
  });
  it('a heavier weight that was completed becomes the new base', () => {
    expect(evaluateBlock(block(), sets(3, 55, 10), 2, load).next).toMatchObject({ weight: 55, reps: 11 });
  });
});

describe('difficulty 4', () => {
  it('repeats exactly, even at the top of the range', () => {
    const o = evaluateBlock(block({ reps: 12 }), sets(3, 50, 12), 4, load);
    expect(o.next).toMatchObject({ weight: 50, reps: 12, failStreak: 0 });
  });
  it('breaks a fail streak', () => {
    expect(evaluateBlock(block({ failStreak: 1 }), sets(3, 50, 10), 4, load).next.failStreak).toBe(0);
  });
});

describe('difficulty 5 or missed reps', () => {
  it('first time: repeat, streak 1', () => {
    const o = evaluateBlock(block(), sets(3, 50, 10), 5, load);
    expect(o.next).toMatchObject({ weight: 50, reps: 10, failStreak: 1 });
  });
  it('missed reps counts as a failure even at difficulty 3', () => {
    const o = evaluateBlock(block(), sets(3, 50, 10, 10, 8), 3, load);
    expect(o.next).toMatchObject({ weight: 50, reps: 10, failStreak: 1 });
  });
  it('fewer sets than planned counts as missed', () => {
    expect(evaluateBlock(block(), sets(2, 50, 10), 2, load).next.failStreak).toBe(1);
  });
  it('a lighter weight than planned counts as missed', () => {
    expect(evaluateBlock(block(), sets(3, 45, 10), 2, load).next).toMatchObject({ weight: 50, failStreak: 1 });
  });
  it('second time in a row: weight down ~10%, reps to the bottom', () => {
    const o = evaluateBlock(block({ failStreak: 1 }), sets(3, 50, 9), 5, load);
    expect(o.next).toMatchObject({ weight: 45, reps: 8, failStreak: 0 });
    expect(o.reason).toContain('45');
  });
  it('reduction stays on the machine grid', () => {
    const o = evaluateBlock(block({ weight: 77, reps: 15, repMin: 12, repMax: 20, failStreak: 1 }), sets(3, 77, 13), 5, load);
    expect(o.next.weight).toBe(69.5);
  });
  it('reductionSteps: about 10%, at least one increment', () => {
    expect(reductionSteps(50, 2.5)).toBe(2);
    expect(reductionSteps(90, 2.5)).toBe(3);
    expect(reductionSteps(22.5, 2.5)).toBe(1);
    expect(reductionSteps(7, 1)).toBe(1);
    expect(reductionSteps(120, 2.5)).toBe(4);
  });
});

describe('menstrual-cycle protected window', () => {
  it('a failure in the protected window repeats and does not count', () => {
    const o = evaluateBlock(block(), sets(3, 50, 8), 5, prot);
    expect(o.next).toMatchObject({ weight: 50, reps: 10, failStreak: 0 });
    expect(o.reason).toContain('מוגן');
  });
  it('does not complete a streak either', () => {
    const o = evaluateBlock(block({ failStreak: 1 }), sets(3, 50, 8), 5, prot);
    expect(o.next).toMatchObject({ weight: 50, failStreak: 1 });
  });
  it('fail, protected fail, fail -> reduction (protected sessions are skipped)', () => {
    const a = evaluateBlock(block(), sets(3, 50, 8), 5, load).next;
    const b = evaluateBlock(a, sets(3, 50, 8), 5, prot).next;
    const c = evaluateBlock(b, sets(3, 50, 8), 5, load).next;
    expect(c).toMatchObject({ weight: 45, reps: 8 });
  });
  it('good results still progress normally', () => {
    expect(evaluateBlock(block({ reps: 12 }), sets(3, 50, 12), 2, prot).next.weight).toBe(52.5);
    expect(evaluateBlock(block(), sets(3, 50, 10), 2, prot).next.reps).toBe(11);
  });
});

describe('pull-ups with bands', () => {
  const band: BlockOptions = { increment: 1, mode: 'band', protectedSession: false };
  it('adds reps within the band range', () => {
    const o = evaluateBlock(block({ band: 'thin', reps: 3, repMin: 3, repMax: 8, weight: 0 }), sets(3, 0, 3), 2, band);
    expect(o.next.reps).toBe(4);
  });
  it('medium band at the top -> thin band, reps reset', () => {
    const o = evaluateBlock(block({ band: 'medium', reps: 8, repMin: 3, repMax: 8, weight: 0 }), sets(3, 0, 8), 3, band);
    expect(o.next).toMatchObject({ band: 'thin', reps: 3, repMin: 3, repMax: 8 });
  });
  it('thin band at the top asks how to go unassisted', () => {
    const o = evaluateBlock(block({ band: 'thin', reps: 8, repMin: 3, repMax: 8, weight: 0 }), sets(3, 0, 8), 2, band);
    expect(o.graduate).toBe(true);
    expect(o.next.band).toBe('thin');
  });
  it('band at the top with difficulty 4 does not move', () => {
    const o = evaluateBlock(block({ band: 'thin', reps: 8, repMin: 3, repMax: 8, weight: 0 }), sets(3, 0, 8), 4, band);
    expect(o.graduate).toBeUndefined();
    expect(o.next.reps).toBe(8);
  });
  it('unassisted at the top stays', () => {
    const o = evaluateBlock(block({ band: 'none', reps: 6, repMin: 2, repMax: 6, weight: 0 }), sets(3, 0, 6), 2, band);
    expect(o.next).toMatchObject({ band: 'none', reps: 6 });
  });
  it('two failures in a row -> one rep fewer', () => {
    const o = evaluateBlock(block({ band: 'none', reps: 4, repMin: 2, repMax: 6, weight: 0, failStreak: 1 }), sets(3, 0, 3), 5, band);
    expect(o.next).toMatchObject({ reps: 3, failStreak: 0 });
  });
});

describe('assisted machine', () => {
  const assist: BlockOptions = { increment: 2.5, mode: 'assist', protectedSession: false };
  it('top of range -> less counterweight', () => {
    const o = evaluateBlock(block({ weight: 30, reps: 12 }), sets(3, 30, 12), 2, assist);
    expect(o.next).toMatchObject({ weight: 27.5, reps: 8 });
  });
  it('more assistance than planned counts as missed', () => {
    expect(evaluateBlock(block({ weight: 30 }), sets(3, 32.5, 10), 2, assist).next.failStreak).toBe(1);
  });
  it('two failures -> more assistance', () => {
    expect(evaluateBlock(block({ weight: 30, failStreak: 1 }), sets(3, 30, 7), 5, assist).next.weight).toBe(32.5);
  });
});

describe('evaluateExercise', () => {
  const log = (blockId: string, n: number, weight: number, reps: number, extra: Partial<SetLog> = {}): SetLog[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${blockId}${i}`, kind: 'work', blockId, weight, reps, done: true, ...extra }));
  const barbell = { kind: 'standard' as const, equipment: 'barbell' as const, increment: 2.5 };

  it('pyramid set groups progress separately and warm-ups are ignored', () => {
    const targets = [
      block({ id: 'b90', label: 'סט בינוני', sets: 1, reps: 12, weight: 90 }),
      block({ id: 'b120', label: 'סטים כבדים', sets: 2, reps: 6, weight: 120, repMin: 5, repMax: 8 }),
    ];
    const s = [
      { id: 'w', kind: 'warmup' as const, weight: 60, reps: 3, done: true },
      ...log('b90', 1, 90, 12),
      ...log('b120', 2, 120, 6),
    ];
    const o = evaluateExercise(barbell, targets, s, 2, false);
    expect(o.next[0]).toMatchObject({ weight: 92.5, reps: 8 });
    expect(o.next[1]).toMatchObject({ weight: 120, reps: 7 });
    expect(o.reasons[0]).toContain('סט בינוני');
  });

  it('finisher sets are ignored', () => {
    const s = [...log('main', 3, 20, 10), { id: 'f', kind: 'finisher' as const, weight: 0, reps: 2, done: true }];
    expect(evaluateExercise(barbell, [block({ weight: 20 })], s, 2, false).next[0].reps).toBe(11);
  });

  it('giant sets use the weaker of the two parts', () => {
    const s = log('main', 3, 60, 12, { reps2: 10 });
    const o = evaluateExercise({ ...barbell, kind: 'giant' }, [block({ weight: 60 })], s, 2, false);
    expect(o.next[0]).toMatchObject({ weight: 60, reps: 11 });
  });

  it('missing difficulty is treated as 3 and explained', () => {
    const o = evaluateExercise(barbell, [block()], log('main', 3, 50, 10), undefined, false);
    expect(o.next[0].reps).toBe(11);
    expect(o.reasons[0]).toContain('קושי 3');
  });

  it('pull-up graduation sets a pending choice', () => {
    const o = evaluateExercise(
      { kind: 'pullup', equipment: 'bodyweight', increment: 1 },
      [block({ id: 'band', band: 'thin', reps: 8, repMin: 3, repMax: 8, weight: 0 })],
      log('band', 3, 0, 8),
      3,
      false,
    );
    expect(o.pending).toEqual({ type: 'band-graduation', blockId: 'band' });
  });

  it('a skipped set (not done) counts as missing', () => {
    const s = log('main', 3, 50, 10);
    s[2].done = false;
    expect(evaluateExercise(barbell, [block()], s, 2, false).next[0].failStreak).toBe(1);
  });
});

describe('helpers', () => {
  it('drop weight is ~78% rounded to the increment', () => {
    expect(dropWeight(90, 0.78, 2.5)).toBe(70);
    expect(dropWeight(92.5, 0.78, 2.5)).toBe(72.5);
  });
  it('plates per side', () => {
    expect(platesPerSide(22.5, 20)).toEqual({ plates: [1.25], remainder: 0 });
    expect(platesPerSide(60, 20)).toEqual({ plates: [20], remainder: 0 });
    expect(platesPerSide(92.5, 20)).toEqual({ plates: [20, 15, 1.25], remainder: 0 });
    expect(platesPerSide(15, 20)).toBeNull();
  });
});
