/**
 * Starting weights for alternatives done for the first time, and refining the
 * conversion factors between a slot's primary exercise and its alternatives.
 */
import type { AppData, BlockTarget, ExerciseDef, ExerciseState, Session, SlotDef } from '../types';
import { e1rm, fmtNum, fmtW, round2 } from './format';
import { modeFor } from './progression';
import { lastLogFor, statsOf } from './records';

/** For an alternative with no known factor (e.g. one the user added). Deliberately conservative. */
export const DEFAULT_FACTOR = 0.6;

/** The weight that gives this e1RM at this many reps (inverse Epley). */
export function weightForReps(oneRm: number, reps: number): number {
  if (reps <= 1) return oneRm;
  return oneRm / (1 + reps / 30);
}

/** Round down to the equipment increment. */
export function floorToIncrement(weight: number, increment: number): number {
  return round2(Math.floor(weight / increment + 1e-9) * increment);
}

/** Current strength of the slot's primary exercise: its latest session, or else its prescription. */
export function primaryE1rm(slot: SlotDef, data: Pick<AppData, 'program' | 'states' | 'sessions'>): number | null {
  const id = slot.variants[0];
  const def = data.program.exercises[id];
  if (!def || modeFor(def) !== 'load') return null;
  const last = lastLogFor(data.sessions, id);
  if (last) {
    const s = statsOf(last.log).maxE1rm;
    if (s > 0) return s;
  }
  const st = data.states[id];
  if (!st?.blocks.length) return null;
  return Math.max(...st.blocks.map((b) => e1rm(b.weight, b.reps)));
}

export function factorFor(slot: SlotDef, exerciseId: string, program?: AppData['program']): number {
  const known = slot.factors?.[exerciseId];
  if (known != null) return known;
  // Unknown alternative: halve for each side split the primary doesn't have (per hand, one leg, one arm).
  let f = DEFAULT_FACTOR;
  const def = program?.exercises[exerciseId];
  const primary = program?.exercises[slot.variants[0]];
  if (def && primary) {
    if (def.perHand && !primary.perHand) f *= 0.5;
    if (def.perLeg && !primary.perLeg) f *= 0.5;
    if (def.perArm && !primary.perArm) f *= 0.5;
  }
  return f;
}

/** Does this exercise need a fresh estimate before it is done? */
export function needsEstimate(state: ExerciseState | undefined): boolean {
  return !state || (!!state.calibration && state.sessions === 0 && !state.manual);
}

/** A first-time prescription for an alternative, marked as a calibration session. */
export function estimateState(
  slot: SlotDef,
  def: ExerciseDef,
  data: Pick<AppData, 'program' | 'states' | 'sessions'>,
  startWeight?: number,
): ExerciseState {
  const scheme = def.scheme ?? defaultScheme(slot, data);
  const mode = modeFor(def);
  const block: BlockTarget = {
    id: 'main',
    sets: scheme.sets,
    reps: scheme.reps,
    repMin: scheme.repMin,
    repMax: scheme.repMax,
    weight: 0,
    failStreak: 0,
    ...(mode === 'band' ? { band: scheme.band ?? 'medium' } : {}),
  };
  const primary = data.program.exercises[slot.variants[0]];
  let reason: string;

  if (startWeight != null && mode !== 'band' && mode !== 'reps') {
    block.weight = startWeight;
    reason = `סשן כיול: מתחילים מהמשקל שהוזן (${fmtW(startWeight, def.perHand)}). כדאי להתאים לפי התחושה. מהפעם הבאה ההתקדמות רגילה.`;
  } else if (mode === 'load') {
    const one = primaryE1rm(slot, data);
    const factor = factorFor(slot, def.id, data.program);
    if (one) {
      const raw = weightForReps(one * factor, scheme.reps);
      let w = floorToIncrement(raw, def.increment);
      if (def.barWeight != null) w = Math.max(def.barWeight, w);
      if (w <= 0) w = def.increment;
      block.weight = w;
      reason = `סשן כיול: המשקל הוערך לפי ${primary?.name ?? 'התרגיל הראשי'} (1RM משוער ${fmtNum(Math.round(one))} ק״ג) ועוגל כלפי מטה. כדאי להתאים לפי התחושה. מהפעם הבאה ההתקדמות רגילה.`;
    } else {
      block.weight = scheme.weight ?? def.barWeight ?? def.increment;
      reason = 'סשן כיול: אין עדיין נתונים להערכה, אז כדאי לבחור משקל לפי התחושה. מהפעם הבאה ההתקדמות רגילה.';
    }
  } else if (mode === 'assist') {
    block.weight = scheme.weight ?? 30;
    reason = 'סשן כיול: כדאי לבחור סיוע שמאפשר את החזרות בקושי 3 בערך. מהפעם הבאה ההתקדמות רגילה.';
  } else {
    reason = `פעם ראשונה בתרגיל הזה: מתחילים מ-${scheme.reps} חזרות, ומשם ההתקדמות רגילה.`;
  }

  return { blocks: [block], reasons: [reason], calibration: true, sessions: 0 };
}

function defaultScheme(slot: SlotDef, data: Pick<AppData, 'states'>): NonNullable<ExerciseDef['scheme']> {
  const b = data.states[slot.variants[0]]?.blocks[0];
  return b
    ? { sets: b.sets, reps: b.reps, repMin: b.repMin, repMax: b.repMax }
    : { sets: 3, reps: 10, repMin: 8, repMax: 12 };
}

/**
 * After an alternative was done, move its factor halfway toward what was actually observed.
 * Only when the primary has real history and both are weighted exercises.
 */
export function refinedFactor(
  slot: SlotDef,
  exerciseId: string,
  observedE1rm: number,
  program: AppData['program'],
  sessionsBefore: Session[],
): number | null {
  const primaryId = slot.variants[0];
  if (exerciseId === primaryId || observedE1rm <= 0) return null;
  const def = program.exercises[exerciseId];
  const primary = program.exercises[primaryId];
  if (!def || !primary || modeFor(def) !== 'load' || modeFor(primary) !== 'load') return null;
  const last = lastLogFor(sessionsBefore, primaryId);
  if (!last) return null;
  const p = statsOf(last.log).maxE1rm;
  if (p <= 0) return null;
  const observed = observedE1rm / p;
  return Math.round((0.5 * factorFor(slot, exerciseId, program) + 0.5 * observed) * 1000) / 1000;
}
