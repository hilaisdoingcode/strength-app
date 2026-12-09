import { useStore } from '../store';
import { useTick } from '../hooks';
import { targetText } from '../logic/format';
import { finishSession, hasProgress } from '../logic/session';
import { Header } from '../components/ui';
import type { ExerciseLog } from '../types';
import { cycleOn, phaseNote, toDay } from '../logic/cycle';

export function WorkoutScreen({ onFinished }: { onFinished: (sessionId: string) => void }) {
  const { data, patch, get, addSession } = useStore();
  useTick(30_000);
  const s = data.active!;
  const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
  const minutes = Math.max(0, Math.round((Date.now() - new Date(s.startedAt).getTime()) / 60000));

  const setExercises = (fn: (xs: ExerciseLog[]) => ExerciseLog[]) => {
    const cur = get().active!;
    patch({ active: { ...cur, exercises: fn(cur.exercises) } });
  };
  const open = (slotId: string) => {
    patch({ active: { ...get().active!, openSlot: slotId } });
    window.scrollTo(0, 0);
  };
  const move = (i: number, dir: -1 | 1) =>
    setExercises((xs) => {
      const j = i + dir;
      if (j < 0 || j >= xs.length) return xs;
      const copy = [...xs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const setStatus = (slotId: string, status: ExerciseLog['status']) =>
    setExercises((xs) => xs.map((x) => (x.slotId === slotId ? { ...x, status } : x)));

  const finish = () => {
    const d = get();
    const notDone = d.active!.exercises.filter((e) => e.status !== 'skipped' && !hasProgress(e));
    if (notDone.length && !confirm(`${notDone.length} תרגילים לא בוצעו ויסומנו כדילוג. לסיים את האימון?`)) return;
    const r = finishSession(d);
    addSession(r.session);
    patch({ states: r.states, meta: r.meta, program: r.program, active: null });
    onFinished(r.session.id);
  };

  const cancel = () => {
    if (!confirm('לבטל את האימון? מה שנרשם בו יימחק.')) return;
    patch({ active: null });
  };

  const firstPending = s.exercises.find((e) => e.status === 'pending');
  const finished = s.exercises.filter((e) => e.status !== 'pending').length;
  const cyc = cycleOn(data.body.periods, toDay(new Date(s.startedAt)), data.body.periodEnds);

  return (
    <div className={`page with-bottom-bar w-${s.workoutId}`}>
      <Header title={`אימון ${s.workoutId} · ${wo.name}`} sub={minutes ? `${minutes} דקות מתחילת האימון` : 'האימון התחיל'} />

      <div className="wo-progress" aria-label={`${finished} מתוך ${s.exercises.length} תרגילים`}>
        <div className="wo-bar"><div className="wo-fill" style={{ width: `${(finished / s.exercises.length) * 100}%` }} /></div>
        <span>{finished} / {s.exercises.length}</span>
      </div>

      {cyc && (cyc.protected || cyc.phase === 'follicular') && <p className="phase-line soft-box">🌸 {phaseNote(cyc)}</p>}

      <div className="list">
        {s.exercises.map((log, i) => {
          const def = data.program.exercises[log.exerciseId];
          const slot = wo.slots.find((x) => x.id === log.slotId)!;
          const total = log.sets.filter((x) => x.kind !== 'finisher').length;
          const done = log.sets.filter((x) => x.done && x.kind !== 'finisher').length;
          const status =
            log.status === 'done' ? 'done' : log.status === 'skipped' ? 'skipped' : hasProgress(log) ? 'progress' : 'pending';
          return (
            <div key={log.slotId} className={`card ex-card ${status}`}>
              <button className="ex-main" onClick={() => open(log.slotId)}>
                <div className="ex-name">
                  {def.id === slot.variants[0] || def.kind === 'free' ? slot.name : def.name}
                  {def.variantLabel && slot.variants.length > 1 && <span className="ex-variant"> · {def.variantLabel}</span>}
                </div>
                <div className="ex-sub">
                  {def.kind === 'free' ? 'חופשי' : log.targets.map((b) => targetText(def, b)).join(' | ')}
                </div>
                <div className="ex-status">
                  {status === 'done' && '✓ בוצע'}
                  {status === 'skipped' && 'דולג'}
                  {status === 'progress' && `${done} מתוך ${total} סטים`}
                </div>
              </button>
              <div className="ex-tools">
                <button className="icon-btn" aria-label="להקדים" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
                <button className="icon-btn" aria-label="לדחות" disabled={i === s.exercises.length - 1} onClick={() => move(i, 1)}>▼</button>
                {log.status === 'skipped' ? (
                  <button className="mini-btn" onClick={() => setStatus(log.slotId, 'pending')}>החזרה</button>
                ) : log.status === 'pending' && !hasProgress(log) ? (
                  <button className="mini-btn" onClick={() => setStatus(log.slotId, 'skipped')}>דילוג</button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <button className="btn ghost small danger" onClick={cancel}>ביטול האימון</button>

      <div className="bottom-bar">
        {firstPending && (
          <button className="btn primary grow" onClick={() => open(firstPending.slotId)}>
            לתרגיל הבא
          </button>
        )}
        <button className={`btn ${firstPending ? 'secondary' : 'primary'} grow`} onClick={finish}>
          סיום האימון
        </button>
      </div>
    </div>
  );
}
