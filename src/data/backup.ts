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

/** Opens the iOS share sheet with a JSON backup (falls back to a download). Must run inside a tap handler. */
export async function exportBackup(data: AppData): Promise<boolean> {
  const now = new Date();
  const payload: BackupFile = { app: APP, format: FORMAT, exportedAt: now.toISOString(), data };
  const name = `strength-backup-${now.toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(payload)], name, { type: 'application/json' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'גיבוי אימונים' });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export async function readBackup(file: File): Promise<AppData> {
  const json = JSON.parse(await file.text()) as Partial<BackupFile>;
  if (json.app !== APP || !json.data?.program || !json.data?.states || !Array.isArray(json.data.sessions)) {
    throw new Error('הקובץ הזה לא נראה כמו גיבוי של האפליקציה.');
  }
  return { ...json.data, program: migrateProgram(json.data.program), body: withBody(json.data.body) };
}
