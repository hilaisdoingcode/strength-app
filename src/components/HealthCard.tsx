import { useState } from 'react';
import { useStore } from '../store';
import { mergeHealth, parseHealthText } from '../logic/health';
import { addDays, toDay } from '../logic/cycle';
import { fmtDayName, fmtNum } from '../logic/format';
import { Sheet } from './ui';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** 7.5 → "7:30" */
const hhmm = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/** Sleep and resting heart rate from Apple Health (through a Shortcut that copies the data). */
export function HealthCard() {
  const { data, get, patch } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState('');
  const h = data.body.health;
  const today = toDay();
  const week = h.sleep.filter((n) => n.date > addDays(today, -7));
  const sleepAvg = avg(week.map((n) => n.hours));
  const lastNight = h.sleep[h.sleep.length - 1];
  const rhrWeek = avg(h.rhr.filter((r) => r.date > addDays(today, -7)).map((r) => r.bpm));

  const run = (raw: string): boolean => {
    const p = parseHealthText(raw);
    if (!p.sleep.length && !p.rhr.length && !p.workouts.length) return false;
    const r = mergeHealth(get().body, p);
    patch({ body: r.body });
    const parts = [
      r.added.nights ? `${r.added.nights} לילות שינה` : '',
      r.added.days ? `${r.added.days} ימי דופק` : '',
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
      <div className="card-title">😴 שינה ודופק</div>
      {h.sleep.length > 0 || h.rhr.length > 0 ? (
        <div className="trend-row">
          {lastNight && (
            <div>
              <span className="muted">לילה אחרון</span>
              <strong>{hhmm(lastNight.hours)}</strong>
            </div>
          )}
          {sleepAvg != null && (
            <div>
              <span className="muted">ממוצע שבוע</span>
              <strong>{hhmm(sleepAvg)}</strong>
            </div>
          )}
          {rhrWeek != null && (
            <div>
              <span className="muted">דופק במנוחה</span>
              <strong>{Math.round(rhrWeek)}</strong>
            </div>
          )}
        </div>
      ) : (
        <p className="muted small-text">
          כאן יופיעו השינה (לפי מצב שינה באייפון), הדופק במנוחה והאימונים מהשעון, אחרי ייבוא מאפליקציית Health.
        </p>
      )}
      <button className="btn primary" onClick={fromClipboard}>📥 ייבוא מ-Health</button>
      <button className="btn ghost small" onClick={() => setPaste(true)}>או הדבקה ידנית</button>
      {msg && <p className="toast-line">{msg}</p>}
      <p className="muted small-text">
        {h.lastImport ? `ייבוא אחרון: ${fmtDayName(h.lastImport)}. ` : ''}
        מריצים את קיצור הדרך "ייבוא לאימונים" (הוא מעתיק את הנתונים), חוזרים לכאן ולוחצים "ייבוא".
        {sleepAvg != null && sleepAvg < 6.5 ? ` ממוצע השינה השבוע ${fmtNum(Math.round(sleepAvg * 10) / 10)} שעות.` : ''}
      </p>
      <Sheet open={paste} onClose={() => setPaste(false)} title="הדבקת נתונים מ-Health">
        <textarea className="note-input paste-box" dir="ltr" placeholder="מדביקים כאן את מה שקיצור הדרך העתיק" value={text} onChange={(e) => setText(e.target.value)} />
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
