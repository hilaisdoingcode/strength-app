import { useState } from 'react';
import { useStore } from '../store';
import { mergeHealth, parseHealthText } from '../logic/health';
import { addDays, toDay } from '../logic/cycle';
import { fmtDayName } from '../logic/format';
import { Sheet } from './ui';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Resting heart rate and exercise minutes from Apple Health (through Shortcuts that copy the data). */
export function HealthCard() {
  const { data, get, patch } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');
  const h = data.body.health;
  const today = toDay();
  const lastRhr = h.rhr[h.rhr.length - 1];
  const exWeek = (h.ex ?? []).filter((e) => e.date > addDays(today, -7)).reduce((a, e) => a + e.min, 0);
  const hasEx = (h.ex ?? []).length > 0;
  const rhrWeek = avg(h.rhr.filter((r) => r.date > addDays(today, -7)).map((r) => r.bpm));

  const run = (raw: string): boolean => {
    const p = parseHealthText(raw);
    if (!p.rhr.length && !p.ex.length && !p.weights.length && !p.workouts.length) return false;
    const r = mergeHealth(get().body, p);
    patch({ body: r.body });
    const parts = [
      r.added.days ? `${r.added.days} ימי דופק` : '',
      r.added.exDays ? `${r.added.exDays} ימי דקות פעילות` : '',
      r.added.weights ? `${r.added.weights} שקילות` : '',
      r.added.workouts === 1 ? 'אימון חדש מהשעון' : r.added.workouts ? `${r.added.workouts} אימונים חדשים מהשעון` : '',
    ].filter(Boolean);
    setMsg(`יובא ✓ ${parts.join(' · ') || 'הכול כבר היה מעודכן'}`);
    return true;
  };

  const fromClipboard = async () => {
    setMsg(null);
    try {
      const t = await navigator.clipboard.readText();
      if (run(t)) return;
      setMsg('בלוח לא נמצאו נתונים מ-Health. קודם מריצים את קיצור הדרך, ואז לוחצים כאן.');
    } catch {
      setPaste(true);
    }
  };

  return (
    <div className="card body-card">
      <div className="card-title">⌚ דופק ופעילות מהשעון</div>
      {h.rhr.length > 0 || hasEx ? (
        <div className="trend-row">
          {lastRhr && (
            <div>
              <span className="muted">דופק במנוחה</span>
              <strong>{lastRhr.bpm}</strong>
            </div>
          )}
          {rhrWeek != null && (
            <div>
              <span className="muted">ממוצע שבוע</span>
              <strong>{Math.round(rhrWeek)}</strong>
            </div>
          )}
          {hasEx && (
            <div>
              <span className="muted">דקות פעילות ב-7 ימים</span>
              <strong>{exWeek}</strong>
            </div>
          )}
        </div>
      ) : (
        <p className="muted small-text">כאן יופיעו הדופק במנוחה ודקות הפעילות מהשעון (הטבעת הירוקה), אחרי ייבוא מאפליקציית Health.</p>
      )}
      <button className="btn primary" onClick={fromClipboard}>📥 ייבוא מ-Health</button>
      <button className="btn ghost small" onClick={() => setPaste(true)}>או הדבקה ידנית</button>
      {msg && <p className="toast-line">{msg}</p>}
      <p className="muted small-text">
        {h.lastImport ? `ייבוא אחרון: ${fmtDayName(h.lastImport)}. ` : ''}
        מריצים קיצור דרך (הוא מעתיק את הנתונים), חוזרים לכאן ולוחצים "ייבוא". לדופק ולדקות הפעילות יש קיצור נפרד לכל אחד, אז מייבאים פעם אחרי כל אחד.
      </p>
      <Sheet open={paste} onClose={() => setPaste(false)} title="הדבקת נתונים מ-Health">
        <textarea className="note-input paste-box" dir="ltr" placeholder="מדביקים כאן את מה שקיצור הדרך העתיק (או שורות שקילה: weight;2026-12-01;61.2)" value={text} onChange={(e) => setText(e.target.value)} />
        <button
          className="btn primary"
          disabled={!text.trim()}
          onClick={() => {
            if (run(text)) {
              setPaste(false);
              setText('');
            } else alert('לא נמצאו בטקסט נתונים מ-Health. כדאי לבדוק שקיצור הדרך רץ עד הסוף.');
          }}
        >
          ייבוא
        </button>
      </Sheet>
    </div>
  );
}
