import type { ExerciseDef, ExerciseLog, Session, SetLog } from '../types';
import { e1rm, fmtNum, fmtW, KG, noWeight } from './format';

export function workingSets(log: ExerciseLog): SetLog[] {
  return log.sets.filter((s) => s.kind === 'work' && s.done);
}

const repsOf = (s: SetLog) => (s.reps2 != null ? Math.min(s.reps, s.reps2) : s.reps);

export interface Best {
  maxWeight: number;
  maxE1rm: number;
  /** Unassisted pull-up reps in one set. */
  maxUnassistedReps: number;
}

export function bestFor(sessions: Session[], exerciseId: string): Best | null {
  let found = false;
  const best: Best = { maxWeight: 0, maxE1rm: 0, maxUnassistedReps: 0 };
  for (const s of sessions) {
    for (const log of s.exercises) {
      if (log.exerciseId !== exerciseId || log.status !== 'done') continue;
      const b = statsOf(log);
      found = true;
      best.maxWeight = Math.max(best.maxWeight, b.maxWeight);
      best.maxE1rm = Math.max(best.maxE1rm, b.maxE1rm);
      best.maxUnassistedReps = Math.max(best.maxUnassistedReps, b.maxUnassistedReps);
    }
  }
  return found ? best : null;
}

export function statsOf(log: ExerciseLog): Best {
  const best: Best = { maxWeight: 0, maxE1rm: 0, maxUnassistedReps: 0 };
  for (const s of workingSets(log)) {
    best.maxWeight = Math.max(best.maxWeight, s.weight);
    best.maxE1rm = Math.max(best.maxE1rm, e1rm(s.weight, repsOf(s)));
    const block = log.targets.find((t) => t.id === s.blockId);
    if (block?.band === 'none') best.maxUnassistedReps = Math.max(best.maxUnassistedReps, s.reps);
  }
  return best;
}

/** Personal records in this log compared to all earlier sessions. None on the first time. */
export function personalRecords(def: ExerciseDef, log: ExerciseLog, previous: Session[]): string[] {
  if (def.kind === 'free') return [];
  const prev = bestFor(previous, def.id);
  if (!prev) return [];
  const now = statsOf(log);
  const out: string[] = [];
  if (def.kind === 'pullup' && def.equipment !== 'assisted') {
    if (now.maxUnassistedReps > prev.maxUnassistedReps) {
      out.push(`שיא מתח בלי גומייה: ${now.maxUnassistedReps} חזרות ברצף!`);
    }
    return out;
  }
  if (def.equipment === 'assisted') return out;
  if (now.maxWeight > prev.maxWeight + 1e-6) {
    out.push(`המשקל הכי כבד אי פעם: ${fmtW(now.maxWeight, def.perHand)}`);
  } else if (now.maxE1rm > prev.maxE1rm + 0.05) {
    out.push(`שיא כוח: 1RM משוער ${fmtNum(Math.round(now.maxE1rm * 10) / 10)} ${KG}`);
  }
  return out;
}

/** The most recent completed log of this exercise. */
export function lastLogFor(sessions: Session[], exerciseId: string): { session: Session; log: ExerciseLog } | null {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const log = sessions[i].exercises.find((e) => e.exerciseId === exerciseId && e.status === 'done');
    if (log) return { session: sessions[i], log };
  }
  return null;
}

/** Human-readable lines describing what was done, e.g. "90 ק״ג: 10, 10, 9". */
export function describeSets(def: ExerciseDef, log: ExerciseLog): string[] {
  if (def.kind === 'free') {
    return (log.free ?? [])
      .map((f) => {
        const reps = f.sets.filter((s) => s.done).map((s) => (s.weight > 0 ? `${fmtNum(s.weight)}×${s.reps}` : String(s.reps)));
        return reps.length ? `${f.name || 'בטן'}: ${reps.join(', ')}` : '';
      })
      .filter(Boolean);
  }
  const lines: string[] = [];
  const warm = log.sets.filter((s) => s.kind === 'warmup' && s.done);
  if (warm.length) lines.push(`חימום: ${warm.map((s) => `${fmtNum(s.weight)}×${s.reps}`).join(', ')}`);

  for (const t of log.targets) {
    const ss = log.sets.filter((s) => s.kind === 'work' && s.blockId === t.id && s.done);
    if (!ss.length) continue;
    const reps = ss.map((s) => (s.reps2 != null ? `${s.reps}+${s.reps2}` : String(s.reps))).join(', ');
    if (def.kind === 'pullup' && def.equipment !== 'assisted') {
      lines.push(`${t.label ?? bandName(t.band)}: ${reps}`);
      continue;
    }
    if (noWeight(def)) {
      lines.push(`חזרות: ${reps}`);
      continue;
    }
    // Group consecutive sets by weight.
    const groups: { w: number; reps: string[] }[] = [];
    for (const s of ss) {
      const r = s.reps2 != null ? `${s.reps}+${s.reps2}` : String(s.reps);
      const g = groups[groups.length - 1];
      if (g && g.w === s.weight) g.reps.push(r);
      else groups.push({ w: s.weight, reps: [r] });
    }
    const prefix = def.equipment === 'assisted' ? 'סיוע ' : '';
    for (const g of groups) lines.push(`${prefix}${fmtW(g.w, def.perHand)}: ${g.reps.join(', ')}`);
  }
  const fin = log.sets.find((s) => s.kind === 'finisher' && s.done);
  if (fin && def.finisher) lines.push(`${def.finisher.label}: ${fin.reps}`);
  return lines;
}

function bandName(band?: string) {
  return band === 'none' ? 'בלי גומייה' : band === 'thin' ? 'גומייה דקה' : band === 'medium' ? 'גומייה בינונית' : 'גומייה עבה';
}
