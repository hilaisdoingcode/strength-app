import type {
  AppData,
  BlockTarget,
  ExerciseDef,
  ExerciseLog,
  ExerciseState,
  FreeItem,
  Meta,
  Program,
  Session,
  SetLog,
  SlotDef,
  WorkoutId,
} from '../types';
import { uid } from './format';
import { evaluateExercise } from './progression';
import { personalRecords, statsOf } from './records';
import { estimateState, needsEstimate, refinedFactor } from './calibration';
import { cycleOn, toDay } from './cycle';

export function buildSets(def: ExerciseDef, blocks: BlockTarget[]): SetLog[] {
  const sets: SetLog[] = [];
  def.warmups?.forEach((w, i) =>
    sets.push({ id: `w${i}`, kind: 'warmup', weight: w.weight, reps: w.reps, done: false }),
  );
  for (const b of blocks) {
    for (let i = 0; i < b.sets; i++) {
      sets.push({
        id: `${b.id}-${i}`,
        kind: 'work',
        blockId: b.id,
        weight: b.weight,
        reps: b.reps,
        reps2: def.kind === 'giant' ? b.reps : undefined,
        checks: def.kind === 'complex' ? def.complex!.steps.map(() => false) : def.kind === 'giant' ? [false] : undefined,
        done: false,
      });
    }
  }
  if (def.finisher) sets.push({ id: 'fin', kind: 'finisher', weight: 0, reps: def.finisher.reps, done: false });
  return sets;
}

export function makeLog(
  slot: SlotDef,
  def: ExerciseDef,
  state: ExerciseState | undefined,
  sessions: Session[] = [],
): ExerciseLog {
  const targets = (state?.blocks ?? []).map((b) => ({ ...b }));
  return {
    slotId: slot.id,
    exerciseId: def.id,
    status: 'pending',
    targets,
    calibration: state?.calibration || undefined,
    sets: buildSets(def, targets),
    free: def.kind === 'free' ? freePrefill(slot, sessions) : undefined,
  };
}

const freshSet = (weight: number, reps: number): SetLog => ({ id: uid(), kind: 'work', weight, reps, done: false });

/** Free abs: start from what was done last time in this slot, or the slot's defaults. */
export function freePrefill(slot: SlotDef, sessions: Session[]): FreeItem[] {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const log = sessions[i].exercises.find((e) => e.slotId === slot.id && e.status === 'done' && e.free?.length);
    if (!log) continue;
    const items = log.free!
      .map((f) => ({
        id: uid(),
        name: f.name,
        weighted: f.weighted,
        sets: f.sets.filter((s) => s.done).map((s) => freshSet(s.weight, s.reps)),
      }))
      .filter((f) => f.sets.length);
    if (items.length) return items;
  }
  return (slot.freeDefaults ?? []).map((d) => ({
    id: uid(),
    name: d.name,
    weighted: d.weight > 0,
    sets: Array.from({ length: d.sets }, () => freshSet(d.weight, d.reps)),
  }));
}

/** The most recent sets of a free exercise with this name, for prefilling. */
export function lastFreeSets(name: string, sessions: Session[]): FreeItem | null {
  const key = name.trim();
  if (!key) return null;
  for (let i = sessions.length - 1; i >= 0; i--) {
    for (const e of sessions[i].exercises) {
      const f = e.free?.find((x) => x.name.trim() === key && x.sets.some((s) => s.done));
      if (f) return { ...f, sets: f.sets.filter((s) => s.done).map((s) => freshSet(s.weight, s.reps)) };
    }
  }
  return null;
}

export function startSession(data: AppData, workoutId: WorkoutId, now = new Date()): Session {
  const wo = data.program.workouts.find((w) => w.id === workoutId)!;
  const cyc = cycleOn(data.body?.periods ?? [], toDay(now), data.body?.periodEnds);
  return {
    id: uid(),
    workoutId,
    startedAt: now.toISOString(),
    protected: !!cyc?.protected,
    phase: cyc?.phase,
    cycleDay: cyc?.day,
    exercises: wo.slots.map((slot) => {
      const exId = slot.variants.includes(data.meta.lastVariant[slot.id]) ? data.meta.lastVariant[slot.id] : slot.variants[0];
      const def = data.program.exercises[exId];
      const st = def.kind !== 'free' && needsEstimate(data.states[exId]) ? estimateState(slot, def, data) : data.states[exId];
      return makeLog(slot, def, st, data.sessions);
    }),
    openSlot: null,
  };
}

export function hasProgress(log: ExerciseLog): boolean {
  return log.sets.some((s) => s.done) || (log.free ?? []).some((f) => f.sets.some((s) => s.done));
}

/**
 * End the workout: run the progression engine for every exercise that was done,
 * record personal records, and advance the rotation.
 */
export function finishSession(
  data: AppData,
  now = new Date(),
): { session: Session; states: Record<string, ExerciseState>; meta: Meta; program: Program } {
  const s = data.active!;
  const states = { ...data.states };
  const lastVariant = { ...data.meta.lastVariant };
  const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
  const factorUpdates: Record<string, Record<string, number>> = {};

  const exercises = s.exercises.map((log): ExerciseLog => {
    if (log.status === 'skipped' || !hasProgress(log)) return { ...log, status: 'skipped' };
    const def = data.program.exercises[log.exerciseId];
    lastVariant[log.slotId] = log.exerciseId;
    const done: ExerciseLog = { ...log, status: 'done' };
    if (def.kind === 'free') return done;

    const prev = states[def.id];
    const o = evaluateExercise(def, log.targets, log.sets, log.difficulty, s.protected, !!log.calibration);
    states[def.id] = {
      blocks: o.next,
      reasons: o.reasons,
      pending: o.pending ?? prev?.pending,
      updatedAt: now.toISOString(),
      sessions: (prev?.sessions ?? 0) + 1,
    };
    const slot = wo.slots.find((x) => x.id === log.slotId);
    if (slot) {
      const f = refinedFactor(slot, def.id, statsOf(done).maxE1rm, data.program, data.sessions);
      if (f != null) (factorUpdates[slot.id] ??= {})[def.id] = f;
    }
    const prs = personalRecords(def, done, data.sessions);
    return { ...done, result: { next: o.next, reasons: o.reasons, prs } };
  });

  const program: Program = Object.keys(factorUpdates).length
    ? {
        ...data.program,
        workouts: data.program.workouts.map((w) => ({
          ...w,
          slots: w.slots.map((sl) => (factorUpdates[sl.id] ? { ...sl, factors: { ...sl.factors, ...factorUpdates[sl.id] } } : sl)),
        })),
      }
    : data.program;

  return {
    session: { ...s, exercises, endedAt: now.toISOString(), openSlot: null },
    states,
    meta: { ...data.meta, lastWorkoutId: s.workoutId, lastVariant },
    program,
  };
}

export type GraduationChoice = 'convert' | 'drop' | 'stay';

/** Resolve the pull-up "thin band mastered" question. */
export function resolveGraduation(state: ExerciseState, choice: GraduationChoice): ExerciseState {
  const blockId = state.pending?.blockId;
  if (!blockId) return state;
  let blocks = state.blocks;
  let reason: string;
  if (choice === 'convert') {
    blocks = blocks.map((b) =>
      b.id === blockId
        ? { ...b, band: 'none', label: 'סטים נוספים בלי גומייה', reps: 2, repMin: 2, repMax: 6, failStreak: 0 }
        : b,
    );
    reason = 'הסטים עם הגומייה הפכו לסטים בלי גומייה. מתחילים מ-2 חזרות.';
  } else if (choice === 'drop') {
    blocks = blocks.filter((b) => b.id !== blockId);
    reason = 'מוותרים על הסטים עם הגומייה. נשארים הסטים בלי גומייה.';
  } else {
    reason = 'נשארים עוד קצת עם הגומייה הדקה.';
  }
  return { ...state, blocks, pending: undefined, reasons: [reason] };
}
