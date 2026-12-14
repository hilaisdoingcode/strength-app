import { describe, expect, it } from 'vitest';
import { emptyBody } from '../data/db';
import { addDays } from './cycle';
import { describeIntakeVsWeight, intakeWeightWeeks, maintenanceEstimate, weekendEffect, weeklyIntake } from './insights';

const TODAY = '2026-12-14'; // Monday

describe('calories insights', () => {
  it('estimates maintenance from intake and the weight trend', () => {
    const b = emptyBody();
    // 30 days at 1700 kcal, weight dropping 0.1 kg every 3 days (~1 kg a month)
    for (let i = 30; i >= 0; i--) {
      const d = addDays(TODAY, -i);
      b.intake.push({ date: d, kcal: 1700, protein: 100 });
      b.weights.push({ date: d, kg: Math.round((62 - (30 - i) / 30) * 100) / 100 });
    }
    const m = maintenanceEstimate(b, TODAY)!;
    expect(m.change).toBeLessThan(-0.7);
    expect(m.kcal).toBeGreaterThanOrEqual(1900);
    expect(m.kcal).toBeLessThanOrEqual(2050);
  });

  it('needs at least 14 logged days for an estimate', () => {
    const b = emptyBody();
    for (let i = 0; i < 10; i++) b.intake.push({ date: addDays(TODAY, -i), kcal: 1800 });
    b.weights.push({ date: addDays(TODAY, -28), kg: 62 }, { date: TODAY, kg: 61.5 });
    expect(maintenanceEstimate(b, TODAY)).toBeNull();
  });

  it('finds that more calories go with weight going up', () => {
    const b = emptyBody();
    let kg = 62;
    for (let w = 10; w >= 1; w--) {
      const start = addDays(TODAY, -1 - 7 * w); // Sunday
      const high = w % 3 === 0;
      for (let d = 0; d < 7; d++) {
        b.intake.push({ date: addDays(start, d), kcal: high ? 2300 : 1600 });
        b.weights.push({ date: addDays(start, d), kg: Math.round(kg * 100) / 100 });
        kg += high ? 0.05 : -0.03;
      }
    }
    const ws = intakeWeightWeeks(b, 26, TODAY);
    expect(ws.length).toBeGreaterThanOrEqual(6);
    expect(describeIntakeVsWeight(ws)).toContain('בשבועות שאכלת יותר, המשקל עלה יותר');
    expect(weeklyIntake(b, 2, TODAY)[0].v).toBe(1600);
  });

  it('compares the weekend with the rest of the week', () => {
    const b = emptyBody();
    for (let i = 0; i < 21; i++) {
      const d = addDays(TODAY, -i);
      const dow = new Date(`${d}T12:00:00`).getDay();
      b.intake.push({ date: d, kcal: dow >= 5 ? 2200 : 1600 });
    }
    expect(weekendEffect(b, TODAY)).toEqual({ weekend: 2200, weekday: 1600 });
  });
});
