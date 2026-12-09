import type { BlockTarget, ExerciseDef, ExerciseState, Program, SlotDef } from '../types';

export const PROGRAM_VERSION = 3;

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

// ---------- Alternatives (phase 3) ----------
// No starting prescription: the first time one is chosen, its weight is estimated from the
// slot's primary exercise (see logic/calibration.ts). Factors live on the slot.
type Scheme = NonNullable<ExerciseDef['scheme']>;
const sc = (sets: number, reps: number, repMin: number, repMax: number, extra: Partial<Scheme> = {}): Scheme => ({
  sets, reps, repMin, repMax, ...extra,
});

const ALTS: ExerciseDef[] = [
  // היפ טראסט (A)
  { id: 'hip-smith', name: 'היפ טראסט בסמית', equipment: 'smith', kind: 'standard', increment: 2.5, muscles: ['glutes'], scheme: sc(3, 10, 8, 12) },
  { id: 'glute-bridge-barbell', name: 'גשר עכוז עם מוט', equipment: 'barbell', kind: 'standard', increment: 2.5, barWeight: 20, muscles: ['glutes'], scheme: sc(3, 10, 8, 12) },
  // רומניין
  { id: 'rdl-db', name: 'רומניין עם משקולות יד', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, muscles: ['hamstrings', 'glutes', 'back'], scheme: sc(3, 10, 8, 12) },
  { id: 'rdl-smith', name: 'רומניין בסמית', equipment: 'smith', kind: 'standard', increment: 2.5, muscles: ['hamstrings', 'glutes', 'back'], scheme: sc(3, 10, 8, 12) },
  { id: 'pull-through', name: 'פול-ת׳רו בכבל', equipment: 'cable', kind: 'standard', increment: 2.5, muscles: ['glutes', 'hamstrings'], scheme: sc(3, 12, 10, 15) },
  // פול דאון צר
  { id: 'pulldown-wide', name: 'פול דאון רחב', equipment: 'cable', kind: 'standard', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 8, 12) },
  { id: 'pulldown-neutral', name: 'פול דאון אחיזה ניטרלית', equipment: 'cable', kind: 'standard', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 8, 12) },
  { id: 'pulldown-single', name: 'פול דאון ביד אחת בכבל', equipment: 'cable', kind: 'standard', increment: 2.5, perArm: true, muscles: ['back', 'arms'], scheme: sc(3, 10, 8, 12) },
  { id: 'pulldown-machine', name: 'פול דאון במכונה', equipment: 'machine', kind: 'standard', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 8, 12) },
  // פתיחות רגליים
  { id: 'abduction-cable', name: 'פתיחות בעמידה בכבל', equipment: 'cable', kind: 'standard', increment: 2.5, perLeg: true, muscles: ['glutes'], scheme: sc(3, 15, 12, 20) },
  { id: 'abduction-band', name: 'פתיחות בישיבה עם גומייה', equipment: 'band', kind: 'standard', increment: 1, muscles: ['glutes'], scheme: sc(3, 20, 15, 30) },
  // כסא רומי
  { id: 'back-ext-45', name: 'פשיטת גו 45°', equipment: 'plate', kind: 'standard', increment: 2.5, muscles: ['back', 'glutes'], scheme: sc(3, 10, 8, 12) },
  { id: 'reverse-hyper', name: 'רוורס היפר', equipment: 'machine', kind: 'standard', increment: 2.5, muscles: ['glutes', 'back'], scheme: sc(3, 12, 10, 15) },
  // מתח
  { id: 'pullup-assisted', name: 'מתח במכונת סיוע', equipment: 'assisted', kind: 'pullup', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 6, 10, { weight: 30 }), note: 'המשקל כאן הוא הסיוע: פחות סיוע = יותר קשה.' },
  { id: 'pullup-band', name: 'מתח עם גומייה', equipment: 'bodyweight', kind: 'pullup', increment: 1, muscles: ['back', 'arms'], scheme: sc(3, 5, 3, 8, { band: 'medium' }) },
  { id: 'pullup-negative', name: 'מתח שלילי (ירידה איטית)', equipment: 'bodyweight', kind: 'standard', increment: 1, muscles: ['back', 'arms'], scheme: sc(3, 3, 3, 6), note: 'קופצים למעלה ויורדים לאט, 3–5 שניות.' },
  // בולגריאן
  { id: 'reverse-lunge-db', name: 'מכרע אחורי עם משקולות', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, perLeg: true, muscles: ['glutes', 'quads'], scheme: sc(3, 10, 8, 12) },
  { id: 'walking-lunge-db', name: 'מכרע הליכה', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, perLeg: true, muscles: ['glutes', 'quads'], scheme: sc(3, 10, 8, 12) },
  { id: 'split-squat-smith', name: 'ספליט סקוואט בסמית', equipment: 'smith', kind: 'standard', increment: 2.5, perLeg: true, muscles: ['glutes', 'quads'], scheme: sc(3, 10, 8, 12) },
  { id: 'deficit-lunge-db', name: 'מכרע אחורי מוגבה', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, perLeg: true, muscles: ['glutes', 'quads'], scheme: sc(3, 10, 8, 12) },
  // קיקבק
  { id: 'kickback-machine', name: 'קיקבק במכונה', equipment: 'machine', kind: 'standard', increment: 2.5, perLeg: true, muscles: ['glutes'], scheme: sc(3, 10, 8, 12) },
  { id: 'kickback-band', name: 'קיקבק עם גומייה', equipment: 'band', kind: 'standard', increment: 1, perLeg: true, muscles: ['glutes'], scheme: sc(3, 15, 12, 25) },
  // לחיצת חזה
  { id: 'bench-db', name: 'לחיצת חזה עם משקולות', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, muscles: ['chest', 'arms', 'shoulders'], scheme: sc(3, 8, 8, 12) },
  { id: 'bench-smith', name: 'לחיצת חזה בסמית', equipment: 'smith', kind: 'standard', increment: 2.5, muscles: ['chest', 'arms', 'shoulders'], scheme: sc(3, 8, 8, 12) },
  { id: 'chest-press-machine', name: 'לחיצת חזה במכונה', equipment: 'machine', kind: 'standard', increment: 2.5, muscles: ['chest', 'arms', 'shoulders'], scheme: sc(3, 8, 8, 12) },
  { id: 'incline-db', name: 'לחיצה בשיפוע עם משקולות', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, muscles: ['chest', 'shoulders', 'arms'], scheme: sc(3, 8, 8, 12) },
  // לחיצת כתפיים
  { id: 'shoulder-machine', name: 'לחיצת כתפיים במכונה', equipment: 'machine', kind: 'standard', increment: 2.5, muscles: ['shoulders', 'arms'], scheme: sc(3, 10, 8, 12) },
  { id: 'arnold-db', name: 'לחיצת ארנולד', equipment: 'dumbbell', kind: 'standard', increment: 1, perHand: true, muscles: ['shoulders', 'arms'], scheme: sc(3, 10, 8, 12) },
  // היפ טראסט גומייה וחצי (C)
  {
    id: 'giant-smith', name: 'היפ טראסט גומייה וחצי', variantLabel: 'סמית', equipment: 'smith', kind: 'giant', increment: 2.5, muscles: ['glutes'],
    note: 'מיני-בנד סביב הירכיים לאורך כל הסבב.',
    giant: { partA: 'היפ טראסט', partB: 'גשר KAS', fixed: '30 פתיחות עם גומייה' }, scheme: sc(3, 10, 8, 12),
  },
  // חתירה
  { id: 'row-cable', name: 'חתירה בכבל בישיבה', equipment: 'cable', kind: 'standard', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 8, 12) },
  { id: 'row-db', name: 'חתירה ביד אחת עם משקולת', equipment: 'dumbbell', kind: 'standard', increment: 1, perArm: true, muscles: ['back', 'arms'], scheme: sc(3, 10, 8, 12) },
  { id: 'tbar-row', name: 'חתירת T בתמיכת חזה', equipment: 'machine', kind: 'standard', increment: 2.5, muscles: ['back', 'arms'], scheme: sc(3, 8, 8, 12) },
  // סטפ אפ
  { id: 'leg-press-single', name: 'לחיצת רגליים ברגל אחת', equipment: 'machine', kind: 'standard', increment: 2.5, perLeg: true, muscles: ['glutes', 'quads'], scheme: sc(3, 12, 10, 15) },
  // פול אובר
  { id: 'pullover-db', name: 'פול אובר עם משקולת', equipment: 'dumbbell', kind: 'standard', increment: 1, muscles: ['back', 'chest'], scheme: sc(3, 12, 10, 15) },
  { id: 'rope-pulldown', name: 'פשיטת כתפיים עם חבל', equipment: 'cable', kind: 'standard', increment: 2.5, muscles: ['back'], scheme: sc(3, 12, 10, 15) },
  // סגירות רגליים
  { id: 'adduction-cable', name: 'סגירות בעמידה בכבל', equipment: 'cable', kind: 'standard', increment: 2.5, perLeg: true, muscles: ['adductors'], scheme: sc(3, 15, 12, 20) },
  { id: 'sumo-goblet', name: 'סקוואט סומו גובלט', equipment: 'dumbbell', kind: 'standard', increment: 1, muscles: ['adductors', 'glutes', 'quads'], scheme: sc(3, 12, 10, 15) },
];

/**
 * Conservative conversion factors: alternative e1RM ≈ factor × primary e1RM
 * (in each exercise's own units, so dumbbells are per hand). Refined as both get logged.
 */
const FACTORS: Record<string, Record<string, number>> = {
  'a-hip': { 'hip-barbell': 1, 'hip-smith': 0.85, 'glute-bridge-barbell': 0.85 },
  'a-rdl': { 'rdl-db': 0.4, 'rdl-smith': 0.85, 'pull-through': 0.5 },
  'a-pulldown': { 'pulldown-wide': 0.9, 'pulldown-neutral': 0.95, 'pulldown-single': 0.4, 'pulldown-machine': 0.9 },
  'a-abd': { 'abduction-cable': 0.12 },
  'a-roman': { 'back-ext-45': 0.9, 'reverse-hyper': 0.8 },
  'b-bulgarian': { 'reverse-lunge-db': 0.95, 'walking-lunge-db': 0.9, 'split-squat-smith': 1.6, 'deficit-lunge-db': 0.85 },
  'b-kickback': { 'kickback-machine': 0.9 },
  'b-bench': { 'bench-db': 0.4, 'bench-smith': 0.9, 'chest-press-machine': 0.9, 'incline-db': 0.35 },
  'b-shoulder': { 'shoulder-machine': 1.6, 'arnold-db': 0.85 },
  'c-giant': { 'giant-barbell': 1, 'giant-smith': 0.85 },
  'c-row': { 'row-cable': 0.9, 'row-db': 0.4, 'tbar-row': 0.8 },
  'c-stepup': { 'stepup-free': 0.8, 'reverse-lunge-db': 0.2, 'leg-press-single': 1 },
  'c-pullover': { 'pullover-db': 0.4, 'rope-pulldown': 0.8 },
  'c-adduction': { 'adduction-cable': 0.12, 'sumo-goblet': 0.25 },
};

export function seedProgram(): Program {
  const exercises: Record<string, ExerciseDef> = {};
  for (const s of SEEDS) {
    const { start: _start, startReason: _r, ...def } = s;
    exercises[s.id] = def;
  }
  for (const a of ALTS) exercises[a.id] = a;
  const slot = (id: string, name: string, variants: string[], extra: Partial<SlotDef> = {}): SlotDef => ({
    id, name, variants, ...(FACTORS[id] ? { factors: { ...FACTORS[id] } } : {}), ...extra,
  });
  return {
    version: PROGRAM_VERSION,
    exercises,
    workouts: [
      {
        id: 'A', name: 'רגליים',
        slots: [
          slot('a-hip', 'היפ טראסט', ['hip-machine', 'hip-barbell', 'hip-smith', 'glute-bridge-barbell']),
          slot('a-rdl', 'רומניין (RDL)', ['rdl-barbell', 'rdl-db', 'rdl-smith', 'pull-through']),
          slot('a-pulldown', 'פול דאון צר', ['pulldown-close', 'pulldown-wide', 'pulldown-neutral', 'pulldown-single', 'pulldown-machine']),
          slot('a-abd', 'פתיחות רגליים', ['abduction-complex', 'abduction-cable', 'abduction-band']),
          slot('a-roman', 'כסא רומי', ['roman-chair', 'back-ext-45', 'reverse-hyper']),
          slot('a-abs', 'בטן', ['abs-free']),
        ],
      },
      {
        id: 'B', name: 'פול באדי 1',
        slots: [
          slot('b-pullup', 'מתח', ['pullup', 'pullup-assisted', 'pullup-band', 'pullup-negative']),
          slot('b-bulgarian', 'בולגריאן', ['bulgarian-db', 'reverse-lunge-db', 'walking-lunge-db', 'split-squat-smith', 'deficit-lunge-db']),
          slot('b-kickback', 'קיקבק', ['kickback-cable', 'kickback-machine', 'kickback-band']),
          slot('b-bench', 'לחיצת חזה', ['bench-barbell', 'bench-db', 'bench-smith', 'chest-press-machine', 'incline-db']),
          slot('b-shoulder', 'לחיצת כתפיים', ['shoulder-db', 'shoulder-machine', 'arnold-db']),
          slot('b-abs', 'בטן', ['abs-free'], { freeDefaults: [{ name: CABLE_ABS, weight: 55, reps: 15, sets: 3 }] }),
        ],
      },
      {
        id: 'C', name: 'פול באדי 2',
        slots: [
          slot('c-giant', 'היפ טראסט גומייה וחצי', ['giant-machine', 'giant-barbell', 'giant-smith']),
          slot('c-row', 'חתירה', ['row-machine', 'row-cable', 'row-db', 'tbar-row']),
          slot('c-stepup', 'סטפ אפ', ['stepup-machine', 'stepup-free', 'reverse-lunge-db', 'leg-press-single']),
          slot('c-pullover', 'פול אובר', ['pullover-cable', 'pullover-db', 'rope-pulldown']),
          slot('c-adduction', 'סגירות רגליים', ['adduction-machine', 'adduction-cable', 'sumo-goblet']),
          slot('c-abs', 'בטן', ['abs-free'], { freeDefaults: [{ name: CABLE_ABS, weight: 50, reps: 15, sets: 3 }] }),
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
  if (out.version < 3) {
    // v3: alternatives. Add the new exercises and append them to each slot; keep everything the user has.
    const seed = seedProgram();
    const exercises = { ...out.exercises };
    for (const [id, def] of Object.entries(seed.exercises)) if (!exercises[id]) exercises[id] = def;
    out = {
      ...out,
      version: 3,
      exercises,
      workouts: out.workouts.map((w) => {
        const seedW = seed.workouts.find((x) => x.id === w.id);
        return {
          ...w,
          slots: w.slots.map((s) => {
            const seedS = seedW?.slots.find((x) => x.id === s.id);
            if (!seedS) return s;
            return {
              ...s,
              variants: [...s.variants, ...seedS.variants.filter((v) => !s.variants.includes(v))],
              factors: { ...(seedS.factors ?? {}), ...(s.factors ?? {}) },
            };
          }),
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
