import { describe, expect, it } from 'vitest';
import type { AppData, Session } from '../types';
import { migrateProgram, seedProgram, seedStates } from '../data/program';
import { deleteSession, finishSession, resolveGraduation, startSession, updateSavedSession } from './session';
import { nextWorkout } from './rotation';

const fresh = (): AppData => ({
  program: seedProgram(),
  states: seedStates(),
  sessions: [],
  active: null,
  meta: { installedAt: '2026-01-01T00:00:00Z', onboarded: true, lastVariant: {} },
  body: { periods: [], periodEnds: {}, weights: [], measurements: [], cardio: [], intake: [], health: { sleep: [], rhr: [] } },
});

function doAll(s: Session, slotId: string, reps?: number, difficulty: 1 | 2 | 3 | 4 | 5 = 2): Session {
  return {
    ...s,
    exercises: s.exercises.map((e) =>
      e.slotId === slotId
        ? { ...e, status: 'done', difficulty, sets: e.sets.map((x) => ({ ...x, done: true, reps: reps ?? x.reps })) }
        : e,
    ),
  };
}

describe('a full workout', () => {
  it('progresses done exercises, skips the rest, and advances the rotation', () => {
    const d = fresh();
    d.active = doAll(startSession(d, 'A'), 'a-rdl');
    const r = finishSession(d);
    expect(r.states['rdl-barbell'].blocks[0]).toMatchObject({ weight: 52.5, reps: 11 });
    expect(r.session.exercises.find((e) => e.slotId === 'a-rdl')!.status).toBe('done');
    expect(r.session.exercises.find((e) => e.slotId === 'a-pulldown')!.status).toBe('skipped');
    expect(r.states['pulldown-close']).toEqual(d.states['pulldown-close']);
    expect(nextWorkout(r.meta.lastWorkoutId)).toBe('B');
  });

  it('remembers the chosen version and keeps separate progression per version', () => {
    const d = fresh();
    const s = startSession(d, 'A');
    // switch hip thrust to the barbell version
    s.exercises = s.exercises.map((e) => (e.slotId === 'a-hip' ? { ...e, exerciseId: 'hip-barbell' } : e));
    d.active = s;
    const r = finishSession(d);
    expect(r.meta.lastVariant['a-hip']).toBeUndefined(); // nothing was done -> not remembered

    const d2 = fresh();
    const s2 = startSession(d2, 'A');
    d2.active = s2;
    d2.meta.lastVariant['a-hip'] = 'hip-barbell';
    const s3 = startSession(d2, 'A');
    expect(s3.exercises[0].exerciseId).toBe('hip-barbell');
    expect(s3.exercises[0].sets[0]).toMatchObject({ kind: 'warmup', weight: 60 });
    expect(s3.exercises[0].sets.filter((x) => x.kind === 'work')).toHaveLength(3);
  });

  it('celebrates a personal record only after the first time', () => {
    const d = fresh();
    d.active = doAll(startSession(d, 'A'), 'a-rdl');
    const r1 = finishSession(d);
    expect(r1.session.exercises.find((e) => e.slotId === 'a-rdl')!.result!.prs).toEqual([]);

    const d2: AppData = { ...d, sessions: [r1.session], states: r1.states, meta: r1.meta, active: null };
    const s2 = startSession(d2, 'A');
    s2.exercises = s2.exercises.map((e) =>
      e.slotId === 'a-rdl' ? { ...e, difficulty: 2, sets: e.sets.map((x) => ({ ...x, done: true, weight: 55 })) } : e,
    );
    d2.active = s2;
    const r2 = finishSession(d2);
    expect(r2.session.exercises.find((e) => e.slotId === 'a-rdl')!.result!.prs[0]).toContain('55');
  });

  it('all abs are free; B and C start with the cable exercise and its old weight', () => {
    const d = fresh();
    for (const id of ['A', 'B', 'C'] as const) {
      const abs = startSession(d, id).exercises.find((e) => e.slotId.endsWith('-abs'))!;
      expect(abs.exerciseId).toBe('abs-free');
    }
    const b = startSession(d, 'B').exercises.find((e) => e.slotId === 'b-abs')!;
    expect(b.free).toHaveLength(1);
    expect(b.free![0]).toMatchObject({ name: 'כפיפות בטן בפולי', weighted: true });
    expect(b.free![0].sets.map((s) => [s.weight, s.reps])).toEqual([[55, 15], [55, 15], [55, 15]]);
    expect(startSession(d, 'A').exercises.find((e) => e.slotId === 'a-abs')!.free).toEqual([]);
  });

  it('free abs prefill from last time in the same slot', () => {
    const d = fresh();
    const s = startSession(d, 'C');
    s.exercises = s.exercises.map((e) =>
      e.slotId === 'c-abs'
        ? { ...e, free: [{ ...e.free![0], sets: e.free![0].sets.map((x, i) => ({ ...x, done: i < 2, weight: 52.5 })) }] }
        : e,
    );
    d.active = s;
    const r = finishSession(d);
    const d2: AppData = { ...d, sessions: [r.session], states: r.states, meta: r.meta, active: null };
    const next = startSession(d2, 'C').exercises.find((e) => e.slotId === 'c-abs')!;
    expect(next.free![0].sets.map((x) => [x.weight, x.done])).toEqual([[52.5, false], [52.5, false]]);
  });

  it('migrates an old saved program so B and C abs become free', () => {
    const old = seedProgram();
    old.version = 1;
    old.workouts = old.workouts.map((w) => ({
      ...w,
      slots: w.slots.map((s) => (s.id === 'b-abs' ? { id: 'b-abs', name: 'בטן', variants: ['abs-cable-b'] } : s)),
    }));
    old.exercises['abs-cable-b'] = { ...old.exercises['abs-free'], id: 'abs-cable-b', kind: 'standard' };
    const m = migrateProgram(old);
    expect(m.version).toBe(3);
    expect(m.workouts[1].slots.find((s) => s.id === 'b-abs')!.variants).toEqual(['abs-free']);
    expect(m.exercises['abs-cable-b']).toBeDefined(); // old history stays readable
  });

  it('pull-up graduation choice converts the banded sets', () => {
    const st = { ...seedStates().pullup, pending: { type: 'band-graduation' as const, blockId: 'band' } };
    const converted = resolveGraduation(st, 'convert');
    expect(converted.blocks[1]).toMatchObject({ band: 'none', reps: 2, repMin: 2, repMax: 6 });
    expect(converted.pending).toBeUndefined();
    expect(resolveGraduation(st, 'drop').blocks).toHaveLength(1);
    expect(resolveGraduation(st, 'stay').blocks[1].band).toBe('thin');
  });
});

describe('cycle-protected sessions', () => {
  it('a workout in the week before the period is protected and stores the phase', () => {
    const d = fresh();
    d.body.periods = ['2026-03-01'];
    const s = startSession(d, 'A', new Date(2026, 2, 24, 18, 0)); // day 24 of 28
    expect(s).toMatchObject({ protected: true, phase: 'pre', cycleDay: 24 });
  });
  it('a workout mid-cycle is not protected', () => {
    const d = fresh();
    d.body.periods = ['2026-03-01'];
    expect(startSession(d, 'A', new Date(2026, 2, 10, 18, 0))).toMatchObject({ protected: false, phase: 'follicular' });
  });
  it('no period data → not protected, no phase', () => {
    const s = startSession(fresh(), 'A');
    expect(s.protected).toBe(false);
    expect(s.phase).toBeUndefined();
  });
  it('two bad protected sessions in a row do not reduce the weight', () => {
    const d = fresh();
    d.body.periods = ['2026-03-01'];
    for (const day of [23, 26]) {
      d.active = doAll(startSession(d, 'A', new Date(2026, 2, day, 18, 0)), 'a-rdl', 5, 5);
      const r = finishSession(d);
      d.states = r.states;
      d.sessions = [...d.sessions, r.session];
    }
    expect(d.states['rdl-barbell'].blocks[0]).toMatchObject({ weight: 52.5, failStreak: 0 });
  });
});

describe('deleting and editing a saved workout', () => {
  const finish = (d: AppData, s: Session) => {
    d.active = s;
    const r = finishSession(d);
    d.states = r.states;
    d.meta = r.meta;
    d.sessions = [...d.sessions, r.session];
    d.active = null;
    return r.session;
  };

  it('deleting the latest workout restores the previous target and the rotation', () => {
    const d = fresh();
    const s1 = finish(d, doAll(startSession(d, 'A'), 'a-rdl', 12, 2));
    expect(d.states['rdl-barbell'].blocks[0].weight).toBe(55);
    const r = deleteSession(d, s1.id);
    expect(r.sessions).toHaveLength(0);
    expect(r.states['rdl-barbell'].blocks[0]).toMatchObject({ weight: 52.5, reps: 10 });
    expect(r.states['rdl-barbell'].sessions).toBe(0);
    expect(r.meta.lastWorkoutId).toBeUndefined();
  });

  it('deleting an older workout leaves the current target alone', () => {
    const d = fresh();
    const s1 = finish(d, doAll(startSession(d, 'A'), 'a-rdl', 12, 2));
    finish(d, doAll(startSession(d, 'A', new Date(Date.now() + 3600_000)), 'a-rdl', undefined, 4));
    const before = d.states['rdl-barbell'];
    const r = deleteSession(d, s1.id);
    expect(r.states['rdl-barbell']).toBe(before);
    expect(r.meta.lastWorkoutId).toBe('A');
  });

  it('editing the latest workout recalculates the next target', () => {
    const d = fresh();
    const s1 = finish(d, doAll(startSession(d, 'A'), 'a-rdl', 12, 2));
    expect(d.states['rdl-barbell'].blocks[0].weight).toBe(55);
    // Oops: it was actually difficulty 4
    const edited = { ...s1, exercises: s1.exercises.map((e) => (e.slotId === 'a-rdl' ? { ...e, difficulty: 4 as const } : e)) };
    const r = updateSavedSession(d, edited);
    expect(r.states['rdl-barbell'].blocks[0]).toMatchObject({ weight: 52.5, reps: 10 });
    expect(r.session.exercises.find((e) => e.slotId === 'a-rdl')!.result!.next[0].weight).toBe(52.5);
  });

  it('un-ticking every set of an exercise removes it and restores its target', () => {
    const d = fresh();
    const s1 = finish(d, doAll(startSession(d, 'A'), 'a-rdl', 12, 2));
    const edited = {
      ...s1,
      exercises: s1.exercises.map((e) => (e.slotId === 'a-rdl' ? { ...e, sets: e.sets.map((x) => ({ ...x, done: false })) } : e)),
    };
    const r = updateSavedSession(d, edited);
    expect(r.session.exercises.find((e) => e.slotId === 'a-rdl')!.status).toBe('skipped');
    expect(r.states['rdl-barbell'].blocks[0].weight).toBe(52.5);
  });

  it('editing an older workout does not change the current target', () => {
    const d = fresh();
    const s1 = finish(d, doAll(startSession(d, 'A'), 'a-rdl', 12, 2));
    finish(d, doAll(startSession(d, 'A', new Date(Date.now() + 3600_000)), 'a-rdl', undefined, 2));
    const cur = d.states['rdl-barbell'];
    const r = updateSavedSession(d, { ...s1, exercises: s1.exercises.map((e) => ({ ...e, difficulty: 5 as const })) });
    expect(r.states['rdl-barbell']).toBe(cur);
  });
});
