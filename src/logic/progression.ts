/**
 * The progression engine: double progression (reps first, then weight), evaluated
 * per exercise and per set group (block) after every session.
 * "Next time" means the next time this same exercise is performed.
 */
import type { BandLevel, BlockTarget, Difficulty, ExerciseDef, PendingChoice, SetLog } from '../types';
import { BAND_LABEL, fmtW, round2 } from './format';

export type ProgressionMode =
  /** Normal weighted exercise: progress = more weight. */
  | 'load'
  /** Assisted machine: progress = less counterweight. */
  | 'assist'
  /** Pull-ups with bands: progress = more reps, then a thinner band. */
  | 'band'
  /** No weight (resistance band, bodyweight): progress = more reps, up to the top of the range. */
  | 'reps';

export interface PerformedSet {
  weight: number;
  reps: number;
}

export interface BlockOptions {
  increment: number;
  mode: ProgressionMode;
  protectedSession: boolean;
  /** First session of an alternative: the weight used becomes the base and failures don't count. */
  calibration?: boolean;
  perHand?: boolean;
}

export interface BlockOutcome {
  next: BlockTarget;
  reason: string;
  /** Pull-ups: the thin band was mastered; ask how to move to unassisted. */
  graduate?: boolean;
}

const EPS = 1e-6;

export const BAND_ORDER: BandLevel[] = ['thick', 'medium', 'thin', 'none'];

export function bandRange(band: BandLevel): [number, number] {
  return band === 'none' ? [2, 6] : [3, 8];
}

/** Default rep range for a prescribed rep count. */
export function repRangeFor(reps: number): [number, number] {
  if (reps <= 5) return [5, 8];
  if (reps <= 10) return [8, 12];
  if (reps <= 12) return [10, 15];
  return [12, 20];
}

/**
 * How many increments to take off after two failed sessions in a row:
 * about 10% of the weight, at least one increment. Staying on the same
 * grid as the current weight keeps odd machine stacks (e.g. 77 kg) valid.
 */
export function reductionSteps(weight: number, increment: number): number {
  return Math.max(1, Math.floor((weight * 0.1) / increment + EPS));
}

function repsWord(n: number): string {
  return n === 1 ? 'חזרה אחת' : `${n} חזרות`;
}

export function evaluateBlock(
  t: BlockTarget,
  performed: PerformedSet[],
  difficulty: Difficulty,
  o: BlockOptions,
): BlockOutcome {
  const w = (n: number) => fmtW(n, o.perHand);
  const inc = o.increment;
  const has = performed.length > 0;
  const minReps = has ? Math.min(...performed.map((p) => p.reps)) : 0;

  // The weight actually used. Going heavier than planned (and completing it) becomes the new base.
  let base = t.weight;
  let weightShort = false;
  if (has && o.mode === 'load') {
    const used = Math.min(...performed.map((p) => p.weight));
    if (used > t.weight + EPS || (o.calibration && used < t.weight - EPS)) base = round2(used);
    else if (used < t.weight - EPS) weightShort = true;
  }
  if (has && o.mode === 'assist') {
    const used = Math.max(...performed.map((p) => p.weight));
    if (used < t.weight - EPS || (o.calibration && used > t.weight + EPS)) base = round2(used);
    else if (used > t.weight + EPS) weightShort = true;
  }

  const missed = performed.length < t.sets || minReps < t.reps || weightShort;
  const allTop = !missed && performed.every((p) => p.reps >= t.repMax);

  // Difficulty 5 or missed target reps: repeat, and reduce after two in a row.
  if (missed || difficulty === 5) {
    const why = missed ? 'היעד לא הושלם במלואו' : 'קושי 5, הגעת לכשל';
    if (o.calibration) {
      return {
        next: { ...t, weight: base, failStreak: 0 },
        reason: `${why}, אז חוזרים על אותו יעד. זה היה סשן כיול, ולכן זה לא נספר להורדת משקל.`,
      };
    }
    if (o.protectedSession) {
      return {
        next: { ...t },
        reason: `${why}, אז חוזרים על אותו יעד. זה שבוע מוגן במחזור, ולכן זה לא נספר להורדת משקל.`,
      };
    }
    const streak = t.failStreak + 1;
    if (streak < 2) {
      return { next: { ...t, failStreak: streak }, reason: `${why}, אז חוזרים על אותו יעד.` };
    }
    if (o.mode === 'band' || o.mode === 'reps') {
      const reps = Math.max(t.repMin, t.reps - 1);
      return {
        next: { ...t, reps, failStreak: 0 },
        reason: `פעמיים ברצף היעד לא הושלם, אז יורדים ל-${repsWord(reps)} כדי לבנות מחדש.`,
      };
    }
    const steps = reductionSteps(t.weight, inc);
    if (o.mode === 'assist') {
      const nw = round2(t.weight + steps * inc);
      return {
        next: { ...t, weight: nw, reps: t.repMin, failStreak: 0 },
        reason: `פעמיים ברצף היעד לא הושלם, אז מוסיפים מעט סיוע (${w(nw)}) ומתחילים מ-${t.repMin} חזרות.`,
      };
    }
    const nw = Math.max(0, round2(t.weight - steps * inc));
    return {
      next: { ...t, weight: nw, reps: t.repMin, failStreak: 0 },
      reason: `פעמיים ברצף היעד לא הושלם, אז המשקל יורד ל-${w(nw)} ומתחילים מ-${t.repMin} חזרות כדי לבנות מחדש.`,
    };
  }

  if (difficulty === 4) {
    return {
      next: { ...t, weight: base, failStreak: 0 },
      reason: 'קושי 4, קרוב לכשל, אז חוזרים בדיוק על אותו יעד.',
    };
  }

  if (allTop) {
    if (o.mode === 'reps') {
      return {
        next: { ...t, reps: t.repMax, failStreak: 0 },
        reason: `הגעת ל-${t.repMax} חזרות! נשארים כאן. כדי להמשיך להתקדם אפשר גומייה חזקה יותר או סט נוסף (בהגדרות).`,
      };
    }
    if (o.mode === 'band') {
      const band = t.band ?? 'none';
      if (band === 'none') {
        return {
          next: { ...t, reps: t.repMax, failStreak: 0 },
          reason: `הגעת ל-${t.repMax} חזרות בלי גומייה! נשארים כאן. אפשר להוסיף סט בהגדרות.`,
        };
      }
      const nextBand = BAND_ORDER[BAND_ORDER.indexOf(band) + 1];
      if (nextBand === 'none') {
        return {
          next: { ...t, failStreak: 0 },
          graduate: true,
          reason: `הגעת ל-${t.repMax} חזרות עם ${BAND_LABEL[band]} בקושי ${difficulty}! הגיע הזמן לעבור לבלי גומייה. בתחילת המתח הבא אפשר לבחור איך.`,
        };
      }
      const [min, max] = bandRange(nextBand);
      return {
        next: { ...t, band: nextBand, reps: min, repMin: min, repMax: max, failStreak: 0 },
        reason: `הגעת ל-${t.repMax} חזרות עם ${BAND_LABEL[band]} בקושי ${difficulty}, אז עוברים ל${BAND_LABEL[nextBand]} ומתחילים מ-${min} חזרות.`,
      };
    }

    const keepHigh = difficulty === 1;
    const reps = keepHigh ? t.repMax : t.repMin;
    const tail = keepHigh ? `ונשארים על ${t.repMax} חזרות` : `ומתחילים שוב מ-${t.repMin} חזרות`;
    if (o.mode === 'assist') {
      const nw = Math.max(0, round2(base - inc));
      return {
        next: { ...t, weight: nw, reps, failStreak: 0 },
        reason: `הגעת ל-${t.repMax} חזרות בקושי ${difficulty}, אז הסיוע יורד ל-${w(nw)} ${tail}.`,
      };
    }
    const nw = round2(base + inc);
    return {
      next: { ...t, weight: nw, reps, failStreak: 0 },
      reason: `הגעת ל-${t.repMax} חזרות בקושי ${difficulty}, אז המשקל עולה ל-${w(nw)} ${tail}.`,
    };
  }

  // Completed the target but not the top of the range: add reps, same weight.
  const step = difficulty === 1 ? 2 : 1;
  const reps = Math.min(t.repMax, minReps + step);
  return {
    next: { ...t, weight: base, reps, failStreak: 0 },
    reason: `השלמת את כל החזרות בקושי ${difficulty}, אז מוסיפים ${repsWord(reps - minReps)}: ${reps} חזרות באותו משקל.`,
  };
}

export function modeFor(def: Pick<ExerciseDef, 'kind' | 'equipment'>): ProgressionMode {
  if (def.equipment === 'assisted') return 'assist';
  if (def.kind === 'pullup') return 'band';
  if (def.equipment === 'band' || def.equipment === 'bodyweight') return 'reps';
  return 'load';
}

/** Exercises where weight is not tracked. */
export function isWeightless(def: Pick<ExerciseDef, 'kind' | 'equipment'>): boolean {
  const m = modeFor(def);
  return m === 'band' || m === 'reps';
}

export interface ExerciseOutcome {
  next: BlockTarget[];
  reasons: string[];
  pending?: PendingChoice;
}

/** Evaluate a whole exercise. Warm-ups and finishers are ignored. */
export function evaluateExercise(
  def: Pick<ExerciseDef, 'kind' | 'equipment' | 'increment' | 'perHand'>,
  targets: BlockTarget[],
  sets: SetLog[],
  difficulty: Difficulty | undefined,
  protectedSession: boolean,
  calibration = false,
): ExerciseOutcome {
  const d: Difficulty = difficulty ?? 3;
  const mode = modeFor(def);
  const next: BlockTarget[] = [];
  const reasons: string[] = [];
  let pending: PendingChoice | undefined;

  for (const t of targets) {
    const performed = sets
      .filter((s) => s.kind === 'work' && s.blockId === t.id && s.done)
      .map((s) => ({ weight: s.weight, reps: s.reps2 != null ? Math.min(s.reps, s.reps2) : s.reps }));
    const o = evaluateBlock(t, performed, d, {
      increment: def.increment,
      mode,
      protectedSession,
      calibration,
      perHand: def.perHand,
    });
    next.push(o.next);
    const label = t.label ?? (mode === 'band' && t.band ? BAND_LABEL[t.band] : undefined);
    reasons.push(targets.length > 1 && label ? `${label}: ${o.reason}` : o.reason);
    if (o.graduate) pending = { type: 'band-graduation', blockId: t.id };
  }
  if (difficulty == null) reasons.unshift('לא נבחר דירוג קושי, אז הונח קושי 3.');
  return { next, reasons, pending };
}
