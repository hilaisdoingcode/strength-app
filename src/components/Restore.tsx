import { useRef, useState, type ReactNode } from 'react';
import type { AppData } from '../types';
import { useStore } from '../store';
import { parseBackup, readBackup } from '../data/backup';
import { Sheet } from './ui';

/**
 * Restore from a backup file or from pasted text. Returns the two actions plus the hidden
 * pieces (file input, paste sheet) that must be rendered once.
 */
export function useRestore(onMsg: (m: string) => void, onRestored?: () => void) {
  const { replaceAll } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');

  const restore = async (d: AppData) => {
    if (!confirm(`לשחזר את הגיבוי? כל הנתונים שבאפליקציה עכשיו יוחלפו בנתונים מהגיבוי (${d.sessions.length} אימונים).`)) return false;
    await replaceAll({ ...d, meta: { ...d.meta, onboarded: true } });
    onMsg(`הגיבוי שוחזר ✓ (${d.sessions.length} אימונים)`);
    onRestored?.();
    return true;
  };

  const fromFile = async (file: File) => {
    try {
      await restore(await readBackup(file));
    } catch (e) {
      onMsg((e as Error).message);
    }
  };
  const fromPaste = async () => {
    try {
      if (await restore(parseBackup(pasted))) {
        setPasteOpen(false);
        setPasted('');
      }
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const hidden: ReactNode = (
    <>
      <input
        ref={fileRef}
        type="file"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void fromFile(f);
        }}
      />
      <Sheet open={pasteOpen} onClose={() => setPasteOpen(false)} title="שחזור מטקסט מודבק">
        <textarea
          className="note-input paste-box"
          placeholder="מדביקים כאן את כל טקסט הגיבוי"
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          dir="ltr"
        />
        <button className="btn primary" disabled={!pasted.trim()} onClick={fromPaste}>
          שחזור
        </button>
      </Sheet>
    </>
  );

  return { pickFile: () => fileRef.current?.click(), openPaste: () => setPasteOpen(true), hidden };
}
