import { describe, expect, it } from 'vitest';
import type { Body, Session } from '../types';
import { addDays } from './cycle';
import { recommendations, weightStatus } from './recommend';

const TODAY = '2026-06-30';
const empty = (): Body => ({ periods: [], periodEnds: {}, weights: [], measurements: [], cardio: [], intake: [], health: { sleep: [], rhr: [] } });
const days = (n: number, f: (d: string, i: number) => void) => {
  for (let i = n - 1; i >= 0; i--) f(addDays(TODAY, -i), n - 1 - i);
};
const withWeights = (slopePerDay: number, start = 70) => {
  const b = empty();
  days(28, (date, i) => b.weights.push({ date, kg: Math.round((start + slopePerDay * i) * 10) / 10 }));
  return b;
};
const sessions = (n: number): Session[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, workoutId: 'A', startedAt: `${addDays(TODAY, -i * 3)}T10:00:00`, protected: false, openSlot: null, exercises: [] }));
const ids = (b: Body, s = sessions(5)) => recommendations(b, s, TODAY).map((t) => t.id);

describe('weight status', () => {
  it('unknown with few weigh-ins', () => {
    const b = empty();
    b.weights = [{ date: TODAY, kg: 70 }];
    expect(weightStatus(b, TODAY).status).toBe('unknown');
  });
  it('flat, losing and too fast', () => {
    expect(weightStatus(withWeights(0), TODAY).status).toBe('flat');
    expect(weightStatus(withWeights(0.02), TODAY).status).toBe('flat');
    expect(weightStatus(withWeights(-0.05), TODAY)).toMatchObject({ status: 'losing', perWeek: -0.4 });
    expect(weightStatus(withWeights(-0.15), TODAY).status).toBe('fast');
  });
});

describe('recommendations', () => {
  it('not enough data → only asks for more weigh-ins', () => {
    expect(ids(empty())).toEqual(['more-data']);
  });

  it('losing steadily → encouragement, no nagging about calories or cardio', () => {
    const r = ids(withWeights(-0.05));
    expect(r[0]).toBe('losing');
    expect(r).not.toContain('kcal');
    expect(r).not.toContain('cardio');
  });

  it('flat weight, little logging → asks to log; low cardio → suggests walks', () => {
    const r = ids(withWeights(0));
    expect(r).toContain('log');
    expect(r).toContain('cardio');
  });

  it('pilates does not count as cardio minutes', () => {
    const b = withWeights(0);
    days(14, (date) => b.cardio.push({ id: date, date, type: 'pilates', minutes: 60 }));
    expect(ids(b)).toContain('cardio');
    const w = withWeights(0);
    days(14, (date) => w.cardio.push({ id: date, date, type: 'walk', minutes: 60 }));
    expect(ids(w)).not.toContain('cardio');
  });

  it('flat weight with good logging → points to a dietitian, never a calorie number to cut', () => {
    const b = withWeights(0);
    days(14, (date) => b.intake.push({ date, kcal: 1800, protein: 130 }));
    const tips = recommendations(b, sessions(5), TODAY);
    const kcal = tips.find((t) => t.id === 'kcal')!;
    expect(kcal.text).toContain('1800');
    expect(kcal.text).toContain('דיאטנית');
    expect(tips.map((t) => t.id)).not.toContain('protein');
  });

  it('low protein → suggests ~1.6 g/kg', () => {
    const b = withWeights(0);
    days(7, (date) => b.intake.push({ date, kcal: 1800, protein: 80 }));
    const t = recommendations(b, sessions(5), TODAY).find((x) => x.id === 'protein')!;
    expect(t.text).toContain('80 גרם');
    expect(t.text).toContain('110 גרם'); // 70 × 1.6 = 112 → 110
  });

  it('flat weight in the protected window → water retention note comes first after the status', () => {
    const b = withWeights(0);
    b.periods = [addDays(TODAY, -24)]; // day 25 of 28
    expect(ids(b)).toContain('water');
  });

  it('waist down while weight is flat → reassurance', () => {
    const b = withWeights(0);
    b.measurements = [
      { date: addDays(TODAY, -28), values: { waist: 72 } },
      { date: TODAY, values: { waist: 71 } },
    ];
    expect(ids(b)[0]).toBe('waist');
  });

  it('few strength workouts → consistency tip', () => {
    expect(ids(withWeights(0), sessions(2))).toContain('strength');
  });

  it('at most 4 tips', () => {
    const b = withWeights(0);
    b.periods = [addDays(TODAY, -24)];
    b.measurements = [{ date: addDays(TODAY, -28), values: { waist: 72 } }, { date: TODAY, values: { waist: 71 } }];
    days(7, (date) => b.intake.push({ protein: 60, date }));
    expect(recommendations(b, sessions(1), TODAY).length).toBe(4);
  });
});

describe('sleep and resting heart rate tips', () => {
  it('suggests an easier day after short nights, and nothing when sleep is fine', () => {
    const base = empty();
    const short = { ...base, health: { sleep: [{ date: '2026-12-13', hours: 5.2 }, { date: '2026-12-14', hours: 5.6 }], rhr: [] } };
    expect(recommendations(short, [], '2026-12-14').some((t) => t.id === 'sleep')).toBe(true);
    const fine = { ...base, health: { sleep: [{ date: '2026-12-13', hours: 7.5 }, { date: '2026-12-14', hours: 7 }], rhr: [] } };
    expect(recommendations(fine, [], '2026-12-14').some((t) => t.id === 'sleep')).toBe(false);
  });
});
