import type { AppData } from '../types';
import { migrateProgram } from './program';
import { withBody } from './db';

const APP = 'strength-app';
const FORMAT = 1;

export interface BackupFile {
  app: string;
  format: number;
  exportedAt: string;
  data: AppData;
}

/** The backup as text (JSON). */
export function backupText(data: AppData, now = new Date()): string {
  const payload: BackupFile = { app: APP, format: FORMAT, exportedAt: now.toISOString(), data };
  return JSON.stringify(payload);
}

/**
 * The backup as a plain-text file. iOS handles .txt / text/plain everywhere (Files can even preview it,
 * so it is easy to see that the file is not empty); a JSON file type was saved as a broken file on an iPhone.
 */
export function backupFile(data: AppData, now = new Date()): File {
  const name = `strength-backup-${now.toISOString().slice(0, 10)}.txt`;
  const bytes = new TextEncoder().encode(backupText(data, now));
  return new File([bytes], name, { type: 'text/plain', lastModified: now.getTime() });
}

/** Opens the iOS share sheet with the backup file (falls back to a download). Must run inside a tap handler. */
export async function exportBackup(data: AppData): Promise<boolean> {
  const file = backupFile(data); // built synchronously, before any await, so the tap still counts
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

const NOT_OURS = 'הקובץ הזה לא נראה כמו גיבוי של האפליקציה.';

/** Parse backup text (from a file or pasted). Throws an error with a Hebrew message. */
export function parseBackup(text: string): AppData {
  const clean = text.replace(/^﻿/, '').trim();
  if (!clean) throw new Error('הקובץ ריק: כנראה הגיבוי הזה לא נשמר כמו שצריך. אפשר לנסות קובץ גיבוי אחר.');
  let json: Partial<BackupFile>;
  try {
    json = JSON.parse(clean) as Partial<BackupFile>;
  } catch {
    throw new Error(clean.startsWith('{') ? 'הקובץ נקטע או פגום, אז אי אפשר לשחזר ממנו. אפשר לנסות קובץ גיבוי אחר.' : NOT_OURS);
  }
  if (json?.app !== APP || !json.data?.program || !json.data?.states || !Array.isArray(json.data.sessions)) throw new Error(NOT_OURS);
  const d = json.data;
  return {
    ...d,
    active: d.active ?? null,
    meta: d.meta ?? { installedAt: new Date().toISOString(), onboarded: true, lastVariant: {} },
    program: migrateProgram(d.program),
    body: withBody(d.body),
  };
}

export async function readBackup(file: File): Promise<AppData> {
  return parseBackup(await file.text());
}
