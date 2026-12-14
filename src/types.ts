export type Equipment = 'barbell' | 'smith' | 'dumbbell' | 'machine' | 'cable' | 'plate' | 'band' | 'bodyweight' | 'assisted';
export type ExerciseKind = 'standard' | 'pullup' | 'complex' | 'giant' | 'free';
export type BandLevel = 'thick' | 'medium' | 'thin' | 'none';
export type Difficulty = 1 | 2 | 3 | 4 | 5;
export type Muscle = 'glutes' | 'hamstrings' | 'quads' | 'adductors' | 'back' | 'chest' | 'shoulders' | 'arms' | 'core';
export type WorkoutId = 'A' | 'B' | 'C';

/** A concrete exercise (one version/variant). Each has its own history and progression. */
export interface ExerciseDef {
  id: string;
  name: string;
  /** Short label for the version picker, e.g. "מכונה". */
  variantLabel?: string;
  equipment: Equipment;
  kind: ExerciseKind;
  /** Smallest weight step, in kg (per hand for dumbbells). */
  increment: number;
  perHand?: boolean;
  perLeg?: boolean;
  /** Reps are counted per arm (one-arm exercises). */
  perArm?: boolean;
  /** Added by the user. */
  custom?: boolean;
  /** Starting scheme for an alternative that has never been done. */
  scheme?: { sets: number; reps: number; repMin: number; repMax: number; weight?: number; band?: BandLevel };
  /** Barbell weight, used for plate loading per side. */
  barWeight?: number;
  muscles: Muscle[];
  note?: string;
  warmups?: { weight: number; reps: number }[];
  /** Logged, never used for progression. */
  finisher?: { label: string; reps: number };
  /** Complex set: main part progresses, the drop part follows at dropRatio of the main weight. */
  complex?: { dropRatio: number; steps: string[] };
  /** Giant set: part A and part B use the same load; the fixed part never changes. */
  giant?: { partA: string; partB: string; fixed: string };
}

/** One group of identical working sets (a pyramid has several). */
export interface BlockTarget {
  id: string;
  label?: string;
  sets: number;
  reps: number;
  weight: number;
  repMin: number;
  repMax: number;
  /** Pull-ups: which band (none = unassisted). */
  band?: BandLevel;
  /** Consecutive failed sessions (protected cycle sessions don't count). */
  failStreak: number;
}

export interface PendingChoice {
  type: 'band-graduation';
  blockId: string;
}

/** The next prescription for an exercise. */
export interface ExerciseState {
  blocks: BlockTarget[];
  reasons: string[];
  pending?: PendingChoice;
  /** The first session of an alternative: the weight was estimated. */
  calibration?: boolean;
  /** The user edited the prescription by hand. */
  manual?: boolean;
  updatedAt?: string;
  sessions: number;
}

export interface SlotDef {
  id: string;
  name: string;
  variants: string[];
  /** Alternative's e1RM ≈ factor × the primary's (variants[0]) e1RM. Refined as both get logged. */
  factors?: Record<string, number>;
  /** Free (abs) slots: what to prefill the first time. */
  freeDefaults?: { name: string; weight: number; reps: number; sets: number }[];
}

export interface WorkoutDef {
  id: WorkoutId;
  name: string;
  slots: SlotDef[];
}

export interface Program {
  version: number;
  exercises: Record<string, ExerciseDef>;
  workouts: WorkoutDef[];
}

export type SetKind = 'warmup' | 'work' | 'finisher';

export interface SetLog {
  id: string;
  kind: SetKind;
  blockId?: string;
  weight: number;
  reps: number;
  /** Giant sets: reps of part B. */
  reps2?: number;
  /** Complex/giant checklist items. */
  checks?: boolean[];
  done: boolean;
}

export interface FreeItem {
  id: string;
  name: string;
  /** Show a weight stepper for this exercise. */
  weighted?: boolean;
  sets: SetLog[];
}

export type LogStatus = 'pending' | 'done' | 'skipped';

export interface ExerciseResult {
  next: BlockTarget[];
  reasons: string[];
  prs: string[];
}

export interface ExerciseLog {
  slotId: string;
  exerciseId: string;
  status: LogStatus;
  /** The prescription at the time of the workout. */
  targets: BlockTarget[];
  calibration?: boolean;
  sets: SetLog[];
  free?: FreeItem[];
  difficulty?: Difficulty;
  note?: string;
  result?: ExerciseResult;
}

export interface Session {
  id: string;
  workoutId: WorkoutId;
  startedAt: string;
  endedAt?: string;
  /** In the protected cycle window. */
  protected: boolean;
  /** Cycle phase on the day of the workout (CyclePhase), and the cycle day. */
  phase?: string;
  cycleDay?: number;
  /** Calories burned (from the watch), optional. */
  kcal?: number;
  exercises: ExerciseLog[];
  /** Which exercise screen is open (null = the workout list). */
  openSlot: string | null;
}

export type ThemeId = 'default' | 'spring' | 'autumn';

export interface Meta {
  installedAt: string;
  onboarded: boolean;
  lastWorkoutId?: WorkoutId;
  lastBackupAt?: string;
  lastVariant: Record<string, string>;
  /** Dismissed "time to measure" reminder for this date. */
  measureSnooze?: string;
  /** Look of the app. */
  theme?: ThemeId;
  /** Personal goals (set in Settings). */
  goals?: Goals;
  /** Goals already celebrated (GoalRow.key), so the celebration shows once. */
  celebrated?: string[];
}

export interface Goals {
  /** Target body weight; start = the 7-day average when the goal was set. */
  weight?: { target: number; start: number };
  /** Strength workouts per week (Sunday–Saturday). */
  perWeek?: number;
  measures?: { key: MeasureKey; target: number; start: number }[];
  /** Working weight (kg) to reach in an exercise. */
  lifts?: { exerciseId: string; target: number; start: number }[];
}

export type MeasureKey = 'waist' | 'hips' | 'thigh' | 'belly' | 'arm';

export interface Measurement {
  date: string;
  values: Partial<Record<MeasureKey, number>>;
}

export type CardioType = 'walk' | 'pilates' | 'run' | 'bike' | 'elliptical' | 'stairs' | 'swim' | 'class' | 'other';

export interface CardioLog {
  id: string;
  /** 'YYYY-MM-DD' */
  date: string;
  type: CardioType;
  minutes: number;
  kcal?: number;
  km?: number;
  note?: string;
  /** Imported from Apple Health (a watch workout). */
  source?: 'health';
}

/** Everything outside the strength program. Dates are local 'YYYY-MM-DD'. */
export interface Body {
  periods: string[];
  /** Last day of each period, keyed by its start date. */
  periodEnds: Record<string, string>;
  weights: { date: string; kg: number }[];
  measurements: Measurement[];
  cardio: CardioLog[];
  /** Calories and protein (g) eaten per day (typed in from Lose It!). */
  intake: { date: string; kcal?: number; protein?: number }[];
  /** Imported from Apple Health. */
  health: HealthData;
}

export interface HealthData {
  /** Resting heart rate per day. */
  /** manual: typed or fixed by hand, so an import never overwrites it. */
  rhr: { date: string; bpm: number; manual?: boolean }[];
  /** Apple Exercise Time (the green ring), minutes per day. */
  ex?: { date: string; min: number; manual?: boolean }[];
  lastImport?: string;
}

export interface AppData {
  program: Program;
  states: Record<string, ExerciseState>;
  sessions: Session[];
  active: Session | null;
  meta: Meta;
  body: Body;
}
