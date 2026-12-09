import type { WorkoutId } from '../types';

export const ROTATION: WorkoutId[] = ['A', 'B', 'C'];

/** The next workout in the fixed A → B → C order, after the one actually done last. */
export function nextWorkout(last?: WorkoutId): WorkoutId {
  if (!last) return 'A';
  return ROTATION[(ROTATION.indexOf(last) + 1) % ROTATION.length];
}

/** The "last workout" value that makes `id` the next one. */
export function lastBefore(id: WorkoutId): WorkoutId {
  return ROTATION[(ROTATION.indexOf(id) + ROTATION.length - 1) % ROTATION.length];
}
