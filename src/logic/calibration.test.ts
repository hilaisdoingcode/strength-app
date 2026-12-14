import { describe, expect, it } from 'vitest';
import type { AppData, Program, Session } from '../types';
import { migrateProgram, seedProgram, seedStates } from '../data/program';
import { estimateState, floorToIncrement, needsEstimate, primaryE1rm, refinedFactor, weightForReps } from './calibration';
import { e1rm } from './format';
import { evaluateBlock, modeFor } from './progression';
import { finishSession, startSession } from './session';

const fresh = (): AppData => ({
  program: seedProgram(),
  states: seedStates(),
  sessions: [],
  active: null,
  meta: { installedAt: '2026-01-01T00:00:00Z', onboarded: true, lastVariant: {} },
  body: { periods: [], periodEnds: {}, weights: [], measurements: [], cardio: [], intake: [], health: { sleep: [], rhr: [] } },
});
const slotOf = (p: Program, id: string) => p.workouts.flatMap((w) => w.slots).find((s) => s.id === id)!;

describe('Epley helpers', () => {
  it('weightForReps is the inverse of e1rm', () => {
    expect(weightForReps(e1rm(80, 10), 10)).toBeCloseTo(80);
    expect(weightForReps(100, 1)).toBe(100);
  });
  it('always rounds down to the increment', () => {
    expect(floorToIncrement(21.99, 2.5)).toBe(20);
    expect(floorToIncrement(22.5, 2.5)).toBe(22.5);
    expect(floorToIncrement(9.9, 1)).toBe(9);
  });
});

describe('first-time estimate for an alternative', () => {
  it('uses the primary prescription when there is no history', () => {
    const d = fresh();
    // RDL primary: 52.5 × 10 → e1RM 70
    expect(primaryE1rm(slotOf(d.program, 'a-rdl'), d)).toBeCloseTo(70);
  });

  it('dumbbell RDL: e1RM × factor → weight for the target reps, rounded down, per hand', () => {
    const d = fresh();
    const slot = slotOf(d.program, 'a-rdl');
    const st = estimateState(slot, d.program.exercises['rdl-db'], d);
    // 70 × 0.4 = 28 → for 10 reps: 21 → per hand, floor to 1 kg = 21
    expect(st.blocks[0]).toMatchObject({ sets: 3, reps: 10, weight: 21, repMin: 8, repMax: 12 });
    expect(st.calibration).toBe(true);
    expect(st.reasons[0]).toContain('סשן כיול');
  });

  it('never estimates below the bar or below one increment', () => {
    const d = fresh();
    const slot = slotOf(d.program, 'a-hip');
    const bridge = estimateState(slot, d.program.exercises['glute-bridge-barbell'], d);
    expect(bridge.blocks[0].weight).toBeGreaterThanOrEqual(20);
    expect(bridge.blocks[0].weight % 2.5).toBe(0);
  });

  it('uses the primary latest session when there is one', () => {
    const d = fresh();
    const session: Session = {
      id: 's1', workoutId: 'A', startedAt: '2026-01-02T10:00:00Z', endedAt: '2026-01-02T11:00:00Z', protected: false, openSlot: null,
      exercises: [{
        slotId: 'a-rdl', exerciseId: 'rdl-barbell', status: 'done', difficulty: 2,
        targets: d.states['rdl-barbell'].blocks,
        sets: [0, 1, 2].map((i) => ({ id: `m${i}`, kind: 'work' as const, blockId: 'main', weight: 60, reps: 10, done: true })),
      }],
    };
    d.sessions = [session];
    expect(primaryE1rm(slotOf(d.program, 'a-rdl'), d)).toBeCloseTo(80);
  });

  it('a manual starting weight wins', () => {
    const d = fresh();
    const st = estimateState(slotOf(d.program, 'a-rdl'), d.program.exercises['rdl-db'], d, 16);
    expect(st.blocks[0].weight).toBe(16);
  });

  it('weightless alternatives start from the scheme reps', () => {
    const d = fresh();
    const st = estimateState(slotOf(d.program, 'a-abd'), d.program.exercises['abduction-band'], d);
    expect(st.blocks[0]).toMatchObject({ reps: 20, repMin: 15, repMax: 30 });
    expect(modeFor(d.program.exercises['abduction-band'])).toBe('reps');
  });

  it('banded pull-up alternative starts on a band', () => {
    const d = fresh();
    const st = estimateState(slotOf(d.program, 'b-pullup'), d.program.exercises['pullup-band'], d);
    expect(st.blocks[0]).toMatchObject({ band: 'medium', reps: 5 });
  });

  it('needsEstimate: only until the first session, and not after a manual edit', () => {
    expect(needsEstimate(undefined)).toBe(true);
    expect(needsEstimate({ blocks: [], reasons: [], calibration: true, sessions: 0 })).toBe(true);
    expect(needsEstimate({ blocks: [], reasons: [], calibration: true, sessions: 0, manual: true })).toBe(false);
    expect(needsEstimate({ blocks: [], reasons: [], sessions: 1 })).toBe(false);
  });
});

describe('calibration session', () => {
  const t = { id: 'main', sets: 3, reps: 10, weight: 20, repMin: 8, repMax: 12, failStreak: 0 };
  const o = { increment: 1, mode: 'load' as const, protectedSession: false, calibration: true };
  it('a lighter weight than estimated becomes the base, not a failure', () => {
    const r = evaluateBlock(t, [0, 1, 2].map(() => ({ weight: 18, reps: 10 })), 2, o);
    expect(r.next).toMatchObject({ weight: 18, reps: 11, failStreak: 0 });
  });
  it('missed reps in calibration do not count toward a reduction', () => {
    const r = evaluateBlock({ ...t, failStreak: 1 }, [0, 1, 2].map(() => ({ weight: 20, reps: 7 })), 5, o);
    expect(r.next).toMatchObject({ weight: 20, failStreak: 0 });
    expect(r.reason).toContain('כיול');
  });

  it('after the first session the alternative progresses normally and is no longer calibration', () => {
    const d = fresh();
    d.meta.lastVariant['a-rdl'] = 'rdl-db';
    const s = startSession(d, 'A');
    const log = s.exercises.find((e) => e.slotId === 'a-rdl')!;
    expect(log.exerciseId).toBe('rdl-db');
    expect(log.calibration).toBe(true);
    s.exercises = s.exercises.map((e) =>
      e.slotId === 'a-rdl' ? { ...e, difficulty: 2, sets: e.sets.map((x) => ({ ...x, done: true })) } : e,
    );
    d.active = s;
    const r = finishSession(d);
    expect(r.states['rdl-db']).toMatchObject({ sessions: 1 });
    expect(r.states['rdl-db'].calibration).toBeFalsy();
    expect(r.states['rdl-db'].blocks[0]).toMatchObject({ weight: 21, reps: 11 });
  });
});

describe('refining factors', () => {
  it('moves halfway toward what was observed, only when the primary has history', () => {
    const d = fresh();
    const slot = slotOf(d.program, 'a-rdl');
    expect(refinedFactor(slot, 'rdl-db', 30, d.program, [])).toBeNull();
    const primarySession: Session = {
      id: 's1', workoutId: 'A', startedAt: '2026-01-02T10:00:00Z', protected: false, openSlot: null,
      exercises: [{
        slotId: 'a-rdl', exerciseId: 'rdl-barbell', status: 'done', difficulty: 2, targets: d.states['rdl-barbell'].blocks,
        sets: [{ id: 'm', kind: 'work', blockId: 'main', weight: 60, reps: 10, done: true }],
      }],
    };
    // primary e1RM 80; observed alt 40 → ratio 0.5; old 0.4 → 0.45
    expect(refinedFactor(slot, 'rdl-db', 40, d.program, [primarySession])).toBeCloseTo(0.45);
    expect(refinedFactor(slot, 'rdl-barbell', 40, d.program, [primarySession])).toBeNull();
  });
});

describe('migration to v3', () => {
  it('adds alternatives to every slot and keeps custom ones and changed factors', () => {
    const old = seedProgram();
    old.version = 2;
    old.workouts = old.workouts.map((w) => ({
      ...w,
      slots: w.slots.map((s) => ({ id: s.id, name: s.name, variants: s.variants.slice(0, s.id === 'a-hip' ? 2 : 1), freeDefaults: s.freeDefaults })),
    }));
    old.workouts[0].slots[1].variants.push('custom-x');
    old.workouts[0].slots[1].factors = { 'rdl-db': 0.5 };
    const m = migrateProgram(old);
    const rdl = m.workouts[0].slots[1];
    expect(m.version).toBe(3);
    expect(rdl.variants).toEqual(['rdl-barbell', 'custom-x', 'rdl-db', 'rdl-smith', 'pull-through']);
    expect(rdl.factors!['rdl-db']).toBe(0.5);
    expect(rdl.factors!['pull-through']).toBe(0.5);
    expect(m.workouts[0].slots[0].variants.slice(0, 2)).toEqual(['hip-machine', 'hip-barbell']);
  });

  it('every slot variant exists as an exercise', () => {
    const p = seedProgram();
    for (const s of p.workouts.flatMap((w) => w.slots)) for (const v of s.variants) expect(p.exercises[v], v).toBeDefined();
  });
});

describe('unknown (custom) alternatives', () => {
  it('halve the default factor for per-hand and one-leg versions of a two-hand primary', () => {
    const d = fresh();
    const slot = slotOf(d.program, 'a-rdl');
    d.program.exercises['custom-x'] = {
      id: 'custom-x', name: 'דדליפט רגל אחת', equipment: 'dumbbell', kind: 'standard', increment: 1,
      perHand: true, perLeg: true, muscles: [], custom: true,
    };
    const st = estimateState(slot, d.program.exercises['custom-x'], d);
    // 70 × 0.6 × 0.5 × 0.5 = 10.5 → for 10 reps 7.875 → 7 per hand
    expect(st.blocks[0].weight).toBe(7);
    expect(st.blocks[0]).toMatchObject({ sets: 3, reps: 10 });
  });
});
