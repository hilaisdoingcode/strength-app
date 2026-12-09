import { useState } from 'react';
import { useStore } from '../store';
import { fmtDayName } from '../logic/format';
import { nextWorkout } from '../logic/rotation';
import { startSession } from '../logic/session';
import type { WorkoutId } from '../types';

const DAY = 86_400_000;

export function Home({ onGoSettings }: { onGoSettings: () => void }) {
  const { data, patch, get } = useStore();
  const [other, setOther] = useState(false);
  const nextId = nextWorkout(data.meta.lastWorkoutId);
  const wo = data.program.workouts.find((w) => w.id === nextId)!;
  const lastSession = data.sessions[data.sessions.length - 1];

  const start = (id: WorkoutId) => patch({ active: startSession(get(), id) });

  const backupRef = data.meta.lastBackupAt ?? data.meta.installedAt;
  const needsBackup = data.sessions.length > 0 && Date.now() - new Date(backupRef).getTime() > 30 * DAY;

  const daysAgo = lastSession ? Math.floor((Date.now() - new Date(lastSession.startedAt).getTime()) / DAY) : null;

  return (
    <div className={`page w-${wo.id}`}>
      <div className="home-head">
        <div className="muted">{fmtDayName(new Date().toISOString())}</div>
        <h1 className="hello">היוש!</h1>
        <div className="flowers" aria-hidden>🌷🌼🌸🌿</div>
      </div>

      {needsBackup && (
        <button className="banner" onClick={onGoSettings}>
          <span>☁️</span>
          <span>עברו יותר מ-30 יום מהגיבוי האחרון. כדאי לגבות עכשיו (לוקח רגע).</span>
        </button>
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

      {lastSession && (
        <p className="muted center">
          אימון אחרון: {lastSession.workoutId} ·{' '}
          {daysAgo === 0 ? 'היום' : daysAgo === 1 ? 'אתמול' : `לפני ${daysAgo} ימים`}
        </p>
      )}
    </div>
  );
}
