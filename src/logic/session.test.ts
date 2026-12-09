import { describe, expect, it } from 'vitest';
import type { AppData, Session } from '../types';
import { seedProgram, seedStates } from '../data/program';
import { finishSession, resolveGraduation, startSession } from './session';
import { nextWorkout } from './rotation';

const fresh = (): AppData => ({
  program: seedProgram(),
  states: seedStates(),
  sessions: [],
  active: null,
  meta: { installedAt: '2026-01-01T00:00:00Z', onboarded: true, lastVariant: {} },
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

  it('pull-up graduation choice converts the banded sets', () => {
    const st = { ...seedStates().pullup, pending: { type: 'band-graduation' as const, blockId: 'band' } };
    const converted = resolveGraduation(st, 'convert');
    expect(converted.blocks[1]).toMatchObject({ band: 'none', reps: 2, repMin: 2, repMax: 6 });
    expect(converted.pending).toBeUndefined();
    expect(resolveGraduation(st, 'drop').blocks).toHaveLength(1);
    expect(resolveGraduation(st, 'stay').blocks[1].band).toBe('thin');
  });
});
