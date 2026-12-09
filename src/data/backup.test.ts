import { describe, expect, it } from 'vitest';
import { backupFile, backupText, parseBackup, readBackup } from './backup';
import { seedProgram } from './program';
import { emptyBody } from './db';
import type { AppData } from '../types';

const data = (): AppData => ({
  program: seedProgram(),
  states: {},
  sessions: [],
  active: null,
  meta: { installedAt: '2026-12-01T00:00:00.000Z', onboarded: true, lastVariant: {} },
  body: { ...emptyBody(), periods: ['2026-12-01'], weights: [{ date: '2026-12-02', kg: 61.5 }] },
});

describe('backup', () => {
  it('round-trips through the file', async () => {
    const f = backupFile(data());
    expect(f.name).toMatch(/^strength-backup-\d{4}-\d\d-\d\d\.txt$/);
    expect(f.type).toBe('text/plain');
    expect(f.size).toBeGreaterThan(1000);
    const d = await readBackup(f);
    expect(d.body.weights[0].kg).toBe(61.5);
    expect(d.program.workouts).toHaveLength(3);
  });

  it('accepts pasted text with a BOM and spaces around it', () => {
    const d = parseBackup(`\uFEFF  \n${backupText(data())}\n  `);
    expect(d.body.periods).toEqual(['2026-12-01']);
  });

  it('gives clear Hebrew errors for empty, cut and foreign files', () => {
    expect(() => parseBackup('')).toThrow('הקובץ ריק');
    expect(() => parseBackup(backupText(data()).slice(0, 200))).toThrow('נקטע');
    expect(() => parseBackup('{"hello":1}')).toThrow('לא נראה כמו גיבוי');
    expect(() => parseBackup('just text')).toThrow('לא נראה כמו גיבוי');
  });

  it('fills defaults that an old backup may miss', () => {
    const b = JSON.parse(backupText(data()));
    delete b.data.active;
    delete b.data.body;
    const d = parseBackup(JSON.stringify(b));
    expect(d.active).toBeNull();
    expect(d.body.cardio).toEqual([]);
  });
});
