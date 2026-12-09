import type { BlockTarget, ExerciseDef, ExerciseState, Program } from '../types';

export const PROGRAM_VERSION = 2;

type Seed = ExerciseDef & { start: Omit<BlockTarget, 'failStreak'>[]; startReason?: string };

const b = (p: Omit<BlockTarget, 'failStreak' | 'id'> & { id?: string }) => ({ id: 'main', ...p });

const SEEDS: Seed[] = [
  // ---------- Workout A ----------
  {
    id: 'hip-machine', name: 'היפ טראסט', variantLabel: 'מכונה', equipment: 'machine', kind: 'standard',
    increment: 2.5, muscles: ['glutes'],
    start: [b({ sets: 4, reps: 10, weight: 90, repMin: 8, repMax: 12 })],
  },
  {
    id: 'hip-barbell', name: 'היפ טראסט', variantLabel: 'מוט חופשי', equipment: 'barbell', kind: 'standard',
    increment: 2.5, barWeight: 20, muscles: ['glutes'],
    warmups: [{ weight: 60, reps: 10 }],
    start: [
      b({ id: 'b90', label: 'סט בינוני', sets: 1, reps: 11, weight: 90, repMin: 8, repMax: 12 }),
      b({ id: 'b120', label: 'סטים כבדים', sets: 2, reps: 6, weight: 120, repMin: 5, repMax: 8 }),
    ],
    startReason: 'לפי ההערה שלך: מוסיפים חזרה בגרסה החופשית.',
  },
  {
    id: 'rdl-barbell', name: 'רומניין (RDL)', equipment: 'barbell', kind: 'standard',
    increment: 2.5, barWeight: 20, muscles: ['hamstrings', 'glutes', 'back'],
    start: [b({ sets: 3, reps: 10, weight: 52.5, repMin: 8, repMax: 12 })],
    startReason: 'לפי ההערה שלך: מוסיפים משקל.',
  },
  {
    id: 'pulldown-close', name: 'פול דאון צר', equipment: 'cable', kind: 'standard',
    increment: 2.5, muscles: ['back', 'arms'],
    start: [b({ sets: 3, reps: 8, weight: 50, repMin: 8, repMax: 12 })],
  },
  {
    id: 'abduction-complex', name: 'פתיחות רגליים', equipment: 'machine', kind: 'complex',
    increment: 2.5, muscles: ['glutes'],
    note: '15 חזרות במשקל הראשי, ומיד ירידה למשקל נמוך יותר לרצף:',
    complex: {
      dropRatio: 0.78,
      steps: ['10 בשכיבה לאחור', '10 בהטיה קדימה', '10 פולסים', 'החזקה 10 שניות'],
    },
    start: [b({ sets: 3, reps: 15, weight: 90, repMin: 12, repMax: 20 })],
  },
  {
    id: 'roman-chair', name: 'כסא רומי', equipment: 'plate', kind: 'standard',
    increment: 2.5, muscles: ['back', 'glutes'],
    finisher: { label: 'פינישר: גב מעוגל', reps: 12 },
    start: [b({ sets: 3, reps: 10, weight: 20, repMin: 8, repMax: 12 })],
  },
  {
    id: 'abs-free', name: 'בטן', equipment: 'bodyweight', kind: 'free',
    increment: 1, muscles: ['core'], start: [],
  },

  // ---------- Workout B ----------
  {
    id: 'pullup', name: 'מתח', equipment: 'bodyweight', kind: 'pullup',
    increment: 1, muscles: ['back', 'arms'],
    start: [
      b({ id: 'free', band: 'none', sets: 3, reps: 2, weight: 0, repMin: 2, repMax: 6 }),
      b({ id: 'band', band: 'thin', sets: 3, reps: 3, weight: 0, repMin: 3, repMax: 8 }),
    ],
  },
  {
    id: 'bulgarian-db', name: 'בולגריאן', equipment: 'dumbbell', kind: 'standard',
    increment: 1, perHand: true, perLeg: true, muscles: ['glutes', 'quads'],
    start: [b({ sets: 3, reps: 10, weight: 12, repMin: 8, repMax: 12 })],
  },
  {
    id: 'kickback-cable', name: 'קיקבק', equipment: 'cable', kind: 'standard',
    increment: 2.5, perLeg: true, muscles: ['glutes'],
    start: [b({ sets: 3, reps: 10, weight: 25, repMin: 8, repMax: 12 })],
  },
  {
    id: 'bench-barbell', name: 'לחיצת חזה', equipment: 'barbell', kind: 'standard',
    increment: 2.5, barWeight: 20, muscles: ['chest', 'arms', 'shoulders'],
    start: [b({ sets: 3, reps: 8, weight: 22.5, repMin: 8, repMax: 12 })],
  },
  {
    id: 'shoulder-db', name: 'לחיצת כתפיים', equipment: 'dumbbell', kind: 'standard',
    increment: 1, perHand: true, muscles: ['shoulders', 'arms'],
    start: [b({ sets: 3, reps: 10, weight: 7, repMin: 8, repMax: 12 })],
  },

  // ---------- Workout C ----------
  {
    id: 'giant-machine', name: 'היפ טראסט גומייה וחצי', variantLabel: 'מכונה', equipment: 'machine', kind: 'giant',
    increment: 2.5, muscles: ['glutes'],
    note: 'מיני-בנד סביב הירכיים לאורך כל הסבב.',
    giant: { partA: 'היפ טראסט', partB: 'גשר KAS', fixed: '30 פתיחות עם גומייה' },
    start: [b({ sets: 3, reps: 10, weight: 65, repMin: 8, repMax: 12 })],
  },
  {
    id: 'giant-barbell', name: 'היפ טראסט גומייה וחצי', variantLabel: 'מוט חופשי', equipment: 'barbell', kind: 'giant',
    increment: 2.5, barWeight: 20, muscles: ['glutes'],
    note: 'מיני-בנד סביב הירכיים לאורך כל הסבב.',
    giant: { partA: 'היפ טראסט', partB: 'גשר KAS', fixed: '30 פתיחות עם גומייה' },
    start: [b({ sets: 3, reps: 10, weight: 62.5, repMin: 8, repMax: 12 })],
    startReason: 'לפי ההערה שלך: מוסיפים משקל בגרסה החופשית.',
  },
  {
    id: 'row-machine', name: 'חתירה', equipment: 'machine', kind: 'standard',
    increment: 2.5, muscles: ['back', 'arms'],
    start: [b({ sets: 3, reps: 8, weight: 40, repMin: 8, repMax: 12 })],
  },
  {
    id: 'stepup-machine', name: 'סטפ אפ', variantLabel: 'מכונה', equipment: 'machine', kind: 'standard',
    increment: 2.5, perLeg: true, muscles: ['glutes', 'quads'],
    start: [b({ sets: 3, reps: 12, weight: 45, repMin: 10, repMax: 15 })],
  },
  {
    id: 'stepup-free', name: 'סטפ אפ', variantLabel: 'חופשי', equipment: 'cable', kind: 'standard',
    increment: 2.5, perLeg: true, muscles: ['glutes', 'quads'],
    note: 'פולי תחתון. עולים על ספסל שמוגבה עם משקולת 10 ק״ג.',
    start: [b({ sets: 3, reps: 12, weight: 37.5, repMin: 10, repMax: 15 })],
    startReason: 'לפי ההערה שלך: מוסיפים משקל.',
  },
  {
    id: 'pullover-cable', name: 'פול אובר', equipment: 'cable', kind: 'standard',
    increment: 2.5, muscles: ['back'],
    start: [b({ sets: 3, reps: 12, weight: 40, repMin: 10, repMax: 15 })],
  },
  {
    id: 'adduction-machine', name: 'סגירות רגליים', equipment: 'machine', kind: 'standard',
    increment: 2.5, muscles: ['adductors'],
    start: [b({ sets: 3, reps: 15, weight: 77, repMin: 12, repMax: 20 })],
  },
];

const CABLE_ABS = 'כפיפות בטן בפולי';

export function seedProgram(): Program {
  const exercises: Record<string, ExerciseDef> = {};
  for (const s of SEEDS) {
    const { start: _start, startReason: _r, ...def } = s;
    exercises[s.id] = def;
  }
  return {
    version: PROGRAM_VERSION,
    exercises,
    workouts: [
      {
        id: 'A', name: 'רגליים',
        slots: [
          { id: 'a-hip', name: 'היפ טראסט', variants: ['hip-machine', 'hip-barbell'] },
          { id: 'a-rdl', name: 'רומניין (RDL)', variants: ['rdl-barbell'] },
          { id: 'a-pulldown', name: 'פול דאון צר', variants: ['pulldown-close'] },
          { id: 'a-abd', name: 'פתיחות רגליים', variants: ['abduction-complex'] },
          { id: 'a-roman', name: 'כסא רומי', variants: ['roman-chair'] },
          { id: 'a-abs', name: 'בטן', variants: ['abs-free'] },
        ],
      },
      {
        id: 'B', name: 'פול באדי 1',
        slots: [
          { id: 'b-pullup', name: 'מתח', variants: ['pullup'] },
          { id: 'b-bulgarian', name: 'בולגריאן', variants: ['bulgarian-db'] },
          { id: 'b-kickback', name: 'קיקבק', variants: ['kickback-cable'] },
          { id: 'b-bench', name: 'לחיצת חזה', variants: ['bench-barbell'] },
          { id: 'b-shoulder', name: 'לחיצת כתפיים', variants: ['shoulder-db'] },
          {
            id: 'b-abs', name: 'בטן', variants: ['abs-free'],
            freeDefaults: [{ name: CABLE_ABS, weight: 55, reps: 15, sets: 3 }],
          },
        ],
      },
      {
        id: 'C', name: 'פול באדי 2',
        slots: [
          { id: 'c-giant', name: 'היפ טראסט גומייה וחצי', variants: ['giant-machine', 'giant-barbell'] },
          { id: 'c-row', name: 'חתירה', variants: ['row-machine'] },
          { id: 'c-stepup', name: 'סטפ אפ', variants: ['stepup-machine', 'stepup-free'] },
          { id: 'c-pullover', name: 'פול אובר', variants: ['pullover-cable'] },
          { id: 'c-adduction', name: 'סגירות רגליים', variants: ['adduction-machine'] },
          {
            id: 'c-abs', name: 'בטן', variants: ['abs-free'],
            freeDefaults: [{ name: CABLE_ABS, weight: 50, reps: 15, sets: 3 }],
          },
        ],
      },
    ],
  };
}

/** Bring a program saved by an older version of the app up to date. Old exercises and their history are kept. */
export function migrateProgram(p: Program): Program {
  let out = p;
  if (out.version < 2) {
    // v2: every abs slot is free (B and C used to be a cable exercise with progression).
    const seed = seedProgram();
    out = {
      ...out,
      version: 2,
      exercises: { ...out.exercises, 'abs-free': seed.exercises['abs-free'] },
      workouts: out.workouts.map((w) => {
        const seedW = seed.workouts.find((x) => x.id === w.id)!;
        return {
          ...w,
          slots: w.slots.map((s) => (s.id === 'b-abs' || s.id === 'c-abs' ? seedW.slots.find((x) => x.id === s.id)! : s)),
        };
      }),
    };
  }
  return out;
}

export function seedStates(): Record<string, ExerciseState> {
  const states: Record<string, ExerciseState> = {};
  for (const s of SEEDS) {
    states[s.id] = {
      blocks: s.start.map((x) => ({ ...x, failStreak: 0 })),
      reasons: s.startReason ? [s.startReason] : [],
      sessions: 0,
    };
  }
  return states;
}
