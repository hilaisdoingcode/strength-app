import { useState } from 'react';
import { useStore } from '../store';
import { fmtDayName } from '../logic/format';
import { nextWorkout } from '../logic/rotation';
import { startSession } from '../logic/session';
import type { WorkoutId } from '../types';
import { daysBetween, toDay } from '../logic/cycle';
import { themeOf } from '../logic/theme';
import { daysSinceMeasure } from '../logic/body';
import { CardioSheet } from '../components/CardioSheet';

const DAY = 86_400_000;

export function Home({ onGoSettings, onGoBody }: { onGoSettings: () => void; onGoBody: () => void }) {
  const { data, patch, get } = useStore();
  const [other, setOther] = useState(false);
  const [cardio, setCardio] = useState(false);
  const today = toDay();
  const sinceMeasure = daysSinceMeasure(data.body.measurements, today);
  const measureDue = (sinceMeasure == null || sinceMeasure >= 7) && data.meta.measureSnooze !== today;
  const snooze = () => patch({ meta: { ...get().meta, measureSnooze: today } });
  const nextId = nextWorkout(data.meta.lastWorkoutId);
  const wo = data.program.workouts.find((w) => w.id === nextId)!;
  const lastSession = data.sessions[data.sessions.length - 1];

  const start = (id: WorkoutId) => patch({ active: startSession(get(), id) });

  const backupRef = data.meta.lastBackupAt ?? data.meta.installedAt;
  const needsBackup = data.sessions.length > 0 && Date.now() - new Date(backupRef).getTime() > 30 * DAY;

  // Calendar days (yesterday evening is "yesterday", even if it was less than 24 hours ago).
  const daysAgo = lastSession ? daysBetween(toDay(new Date(lastSession.startedAt)), today) : null;

  return (
    <div className={`page w-${wo.id}`}>
      <div className="home-head">
        <div className="muted">{fmtDayName(new Date().toISOString())}</div>
        <h1 className="hello">היוש!</h1>
        <div className="flowers" aria-hidden>{themeOf(data.meta.theme).greeting}</div>
      </div>

      {needsBackup && (
        <button className="banner" onClick={onGoSettings}>
          <span>☁️</span>
          <span>עברו יותר מ-30 יום מהגיבוי האחרון. כדאי לגבות עכשיו (לוקח רגע).</span>
        </button>
      )}

      {measureDue && (
        <div className="banner">
          <span>📏</span>
          <button className="banner-text" onClick={onGoBody}>
            {sinceMeasure == null ? 'אפשר להתחיל לעקוב אחרי מדידות (פעם בשבוע).' : `עבר שבוע מהמדידה האחרונה. זמן למדידה חדשה?`}
          </button>
          <button className="icon-btn" aria-label="לא היום" onClick={snooze}>✕</button>
        </div>
      )}

      <div className="card hero">
        <div className="hero-kicker">האימון הבא</div>
        <div className="hero-title">
          <span className="hero-letter">{wo.id}</span>
          {wo.name}
        </div>
        <ul className="hero-list">
          {wo.slots.map((s) => (
            <li key={s.id}>{s.name}</li>
          ))}
        </ul>
        <button className="btn primary big" onClick={() => start(wo.id)}>
          התחלת אימון
        </button>
      </div>

      {other ? (
        <div className="card">
          <div className="card-title">איזה אימון לעשות היום?</div>
          <div className="other-row">
            {data.program.workouts.map((w) => (
              <button key={w.id} className={`btn w-${w.id}`} onClick={() => start(w.id)}>
                {w.id} · {w.name}
              </button>
            ))}
          </div>
          <p className="muted small">הסבב ימשיך מהאימון שבאמת נעשה.</p>
        </div>
      ) : (
        <button className="btn ghost" onClick={() => setOther(true)}>אימון אחר</button>
      )}

      <button className="btn soft" onClick={() => setCardio(true)}>➕ רישום אירובי / פילאטיס</button>
      <CardioSheet open={cardio} onClose={() => setCardio(false)} />

      {lastSession && (
        <p className="muted center">
          אימון אחרון: {lastSession.workoutId} ·{' '}
          {daysAgo === 0 ? 'היום' : daysAgo === 1 ? 'אתמול' : `לפני ${daysAgo} ימים`}
        </p>
      )}
    </div>
  );
}
