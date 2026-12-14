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
import { DayLog, QuickSheet } from '../components/DayLog';
import { MeasureSheet } from './Body';

const DAY = 86_400_000;

export function Home({ onGoSettings, onGoBody }: { onGoSettings: () => void; onGoBody: () => void }) {
  const { data, patch, get } = useStore();
  const [other, setOther] = useState(false);
  const [cardio, setCardio] = useState(false);
  const [quick, setQuick] = useState<'weight' | 'food' | null>(null);
  const [measure, setMeasure] = useState(false);
  const [diary, setDiary] = useState(false);
  const today = toDay();
  const sinceMeasure = daysSinceMeasure(data.body.measurements, today);
  // Measurements are on Thursdays: remind on Thursday (unless done today), or once a Thursday was missed.
  const thursday = new Date().getDay() === 4;
  const measureDue = data.meta.measureSnooze !== today && sinceMeasure !== 0 && (thursday || (sinceMeasure != null && sinceMeasure >= 8));
  const weighedToday = data.body.weights.some((w) => w.date === today);
  const ateLogged = data.body.intake.some((x) => x.date === today);
  const snooze = () => patch({ meta: { ...get().meta, measureSnooze: today } });
  const nextId = nextWorkout(data.meta.lastWorkoutId);
  const wo = data.program.workouts.find((w) => w.id === nextId)!;
  const lastSession = data.sessions[data.sessions.length - 1];

  const start = (id: WorkoutId) => patch({ active: startSession(get(), id) });

  const backupRef = data.meta.lastBackupAt ?? data.meta.installedAt;
  const needsBackup = data.sessions.length > 0 && Date.now() - new Date(backupRef).getTime() > 30 * DAY;

  // Calendar days (yesterday evening is "yesterday", even if it was less than 24 hours ago).
  const daysAgo = lastSession ? daysBetween(toDay(new Date(lastSession.startedAt)), today) : null;

  if (diary) return <DayLog onBack={() => setDiary(false)} />;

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
          <button className="banner-text" onClick={() => setMeasure(true)}>
            {thursday ? 'יום חמישי, יום מדידות! לעדכן מימדי גוף?' : `עברו ${sinceMeasure} ימים מהמדידה האחרונה (המדידות בימי חמישי). לעדכן עכשיו?`}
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

      <div className="quick-row">
        <button className="quick-btn" onClick={() => setQuick('weight')}>
          <span className="quick-icon">⚖️</span>
          <span>הכנסת משקל יומי</span>
          {weighedToday && <span className="quick-done">✓ היום</span>}
        </button>
        <button className="quick-btn" onClick={() => setQuick('food')}>
          <span className="quick-icon">🍽️</span>
          <span>הכנסת יומן תזונתי</span>
          {ateLogged && <span className="quick-done">✓ היום</span>}
        </button>
        <button className="quick-btn" onClick={() => setMeasure(true)}>
          <span className="quick-icon">📏</span>
          <span>עדכון מימדי גוף</span>
          {sinceMeasure === 0 && <span className="quick-done">✓ היום</span>}
        </button>
      </div>
      <button className="btn ghost" onClick={() => setDiary(true)}>📅 יומן כללי (כל מדד, בכל תאריך)</button>
      <QuickSheet kind={quick} onClose={() => setQuick(null)} />
      {measure && <MeasureSheet onClose={() => setMeasure(false)} />}

      {lastSession && (
        <p className="muted center">
          אימון אחרון: {lastSession.workoutId} ·{' '}
          {daysAgo === 0 ? 'היום' : daysAgo === 1 ? 'אתמול' : `לפני ${daysAgo} ימים`}
        </p>
      )}
    </div>
  );
}
