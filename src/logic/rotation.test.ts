import { describe, expect, it } from 'vitest';
import { lastBefore, nextWorkout } from './rotation';

describe('rotation', () => {
  it('starts with A', () => expect(nextWorkout()).toBe('A'));
  it('follows A → B → C → A', () => {
    expect(nextWorkout('A')).toBe('B');
    expect(nextWorkout('B')).toBe('C');
    expect(nextWorkout('C')).toBe('A');
  });
  it('continues from whatever was actually done', () => {
    // planned B, but did C instead -> next is A
    expect(nextWorkout('C')).toBe('A');
  });
  it('lastBefore makes the chosen workout next', () => {
    for (const id of ['A', 'B', 'C'] as const) expect(nextWorkout(lastBefore(id))).toBe(id);
  });
});
