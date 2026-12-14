/** Personal goals: progress from where she started to the target. */
import type { AppData, Body, ExerciseDef, MeasureKey, Program, Session } from '../types';
import { movingAverage, MEASURES } from './body';
import { toDay } from './cycle';
import { chartable, weekStart } from './insights';
import { statsOf } from './records';
import { fmtNum } from './format';

/** Latest 7-day average weight (or null). */
export function currentWeight(body: Body): number | null {
  const ma = movingAverage(body.weights);
  return ma.length ? ma[ma.length - 1].kg : null;
}

export function currentMeasure(body: Body, key: MeasureKey): number | null {
  const m = [...body.measurements].sort((a, b) => a.date.localeCompare(b.date)).filter((x) => x.values[key] != null).pop();
  return m ? m.values[key]! : null;
}

/** Heaviest working weight ever logged in this exercise (0 if none). */
export function liftBest(sessions: Session[], exerciseId: string): number {
  let best = 0;
  for (const s of sessions) for (const e of s.exercises) if (e.exerciseId === exerciseId && e.status === 'done') best = Math.max(best, statsOf(e).maxWeight);
  return best;
}

export function strengthThisWeek(sessions: Session[], today = toDay()): number {
  const from = weekStart(today);
  return sessions.filter((s) => toDay(new Date(s.startedAt)) >= from).length;
}

/** Share of the way from start to target (0–1), in either direction. */
export function progressOf(start: number, current: number, target: number): { pct: number; reached: boolean } {
  const up = target >= start;
  const reached = up ? current >= target : current <= target;
  if (reached) return { pct: 1, reached };
  if (target === start) return { pct: 0, reached };
  return { pct: Math.max(0, Math.min(1, (current - start) / (target - start))), reached };
}

/** Exercises a lift goal can be set for: loaded exercises that appear in the program. */
export function liftOptions(program: Program): ExerciseDef[] {
  const ids = [...new Set(program.workouts.flatMap((w) => w.slots.flatMap((s) => s.variants)))];
  return ids.map((id) => program.exercises[id]).filter((d): d is ExerciseDef => !!d && chartable(d));
}

export interface GoalRow {
  id: string;
  icon: string;
  title: string;
  /** e.g. "61.4 → 58 ק״ג" */
  detail: string;
  /** e.g. "נשארו 3.4 ק״ג" or "הגעת! 🎉" */
  status: string;
  pct: number;
  reached: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function goalRows(data: Pick<AppData, 'meta' | 'body' | 'sessions' | 'program'>, today = toDay()): GoalRow[] {
  const g = data.meta.goals;
  if (!g) return [];
  const rows: GoalRow[] = [];
  if (g.weight) {
    const cur = currentWeight(data.body) ?? g.weight.start;
    const p = progressOf(g.weight.start, cur, g.weight.target);
    rows.push({
      id: 'weight',
      icon: '⚖️',
      title: 'משקל',
      detail: `עכשיו ${fmtNum(cur)} (ממוצע) · יעד ${fmtNum(g.weight.target)} ק״ג`,
      status: p.reached ? 'הגעת ליעד! 🎉' : `נשארו ${fmtNum(r1(Math.abs(g.weight.target - cur)))} ק״ג`,
      ...p,
    });
  }
  if (g.perWeek) {
    const n = strengthThisWeek(data.sessions, today);
    rows.push({
      id: 'perWeek',
      icon: '🏋️‍♀️',
      title: 'אימוני כוח השבוע',
      detail: `${n} מתוך ${g.perWeek}`,
      status: n >= g.perWeek ? 'עמדת ביעד השבועי! 💪' : `עוד ${g.perWeek - n} עד סוף השבוע (שבת)`,
      pct: Math.min(1, n / g.perWeek),
      reached: n >= g.perWeek,
    });
  }
  for (const m of g.measures ?? []) {
    const label = MEASURES.find((x) => x.key === m.key)?.label ?? m.key;
    const cur = currentMeasure(data.body, m.key) ?? m.start;
    const p = progressOf(m.start, cur, m.target);
    rows.push({
      id: `m-${m.key}`,
      icon: '📏',
      title: label,
      detail: `עכשיו ${fmtNum(cur)} · יעד ${fmtNum(m.target)} ס״מ`,
      status: p.reached ? 'הגעת ליעד! 🎉' : `נשארו ${fmtNum(r1(Math.abs(m.target - cur)))} ס״מ`,
      ...p,
    });
  }
  for (const l of g.lifts ?? []) {
    const def = data.program.exercises[l.exerciseId];
    const cur = Math.max(liftBest(data.sessions, l.exerciseId), l.start);
    const p = progressOf(l.start, cur, l.target);
    rows.push({
      id: `l-${l.exerciseId}`,
      icon: '🏆',
      title: def?.name ?? 'תרגיל',
      detail: `הכי כבד עד עכשיו ${fmtNum(cur)} · יעד ${fmtNum(l.target)} ק״ג`,
      status: p.reached ? 'הגעת ליעד! 🎉' : `עוד ${fmtNum(r1(l.target - cur))} ק״ג`,
      ...p,
    });
  }
  return rows;
}
