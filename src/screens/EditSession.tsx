import { useState } from 'react';
import type { Difficulty, ExerciseLog, Session, SetLog } from '../types';
import { useStore } from '../store';
import { DIFFICULTY_LABELS, fmtDayName } from '../logic/format';
import { updateSavedSession } from '../logic/session';
import { Header } from '../components/ui';
import { fullName } from '../components/VariantPicker';
import { FreeAbs, SetRow, setLabel } from './ExerciseScreen';

/** Edit a saved workout: sets, difficulty, notes. Saving recalculates the next targets where needed. */
export function EditSession({ session, onDone }: { session: Session; onDone: () => void }) {
  const { data, get, patch, addSession } = useStore();
  const [draft, setDraft] = useState<Session>(() => structuredClone(session));

  const updateLog = (slotId: string) => (fn: (l: ExerciseLog) => ExerciseLog) =>
    setDraft((d) => ({ ...d, exercises: d.exercises.map((e) => (e.slotId === slotId ? fn(e) : e)) }));
  const setSet = (slotId: string, id: string, p: Partial<SetLog>) =>
    updateLog(slotId)((l) => ({ ...l, sets: l.sets.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

  const save = () => {
    const r = updateSavedSession(get(), draft);
    addSession(r.session);
    patch({ states: r.states });
    onDone();
  };

  const wo = data.program.workouts.find((w) => w.id === draft.workoutId)!;
  const isDone = (l: ExerciseLog) => session.exercises.find((e) => e.slotId === l.slotId)?.status === 'done';
  const ordered = [...draft.exercises.filter(isDone), ...draft.exercises.filter((l) => !isDone(l))];

  return (
    <div className={`page with-bottom-bar w-${draft.workoutId}`}>
      <Header title={`עריכת אימון ${draft.workoutId} · ${wo.name}`} sub={fmtDayName(draft.startedAt)} onBack={onDone} />
      <p className="gentle edit-intro">
        מתקנים משקל, חזרות, סימון ✓ או קושי. אם זה האימון האחרון של התרגיל, היעד לפעם הבאה יחושב מחדש לפי התיקון.
      </p>
      {ordered.map((log) => {
        const def = data.program.exercises[log.exerciseId];
        if (!def) return null;
        const work = log.sets.filter((x) => x.kind === 'work');
        const body = (
          <>
            {def.kind === 'free' ? (
              <FreeAbs log={log} updateLog={updateLog(log.slotId)} history={data.sessions} />
            ) : (
              <>
                <div className="sets">
                  {log.sets.map((set) => (
                    <SetRow key={set.id} def={def} set={set} label={setLabel(def, log, set, work)} onChange={(p) => setSet(log.slotId, set.id, p)} />
                  ))}
                </div>
                <div className="diff-row compact">
                  {([1, 2, 3, 4, 5] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      className={`diff-btn d${d}${log.difficulty === d ? ' on' : ''}`}
                      onClick={() => updateLog(log.slotId)((l) => ({ ...l, difficulty: d }))}
                      title={DIFFICULTY_LABELS[d]}
                    >
                      <span className="diff-num">{d}</span>
                      <span className="diff-label">{DIFFICULTY_LABELS[d]}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <textarea
              className="note-input"
              placeholder="הערה (לא חובה)"
              value={log.note ?? ''}
              onChange={(e) => updateLog(log.slotId)((l) => ({ ...l, note: e.target.value || undefined }))}
            />
          </>
        );
        return isDone(log) ? (
          <div key={log.slotId} className="card edit-ex">
            <div className="card-title">{fullName(def)}</div>
            {body}
          </div>
        ) : (
          <details key={log.slotId} className="card edit-ex skipped-ex">
            <summary>{fullName(def)} <span className="muted">· דולג (אפשר למלא)</span></summary>
            {body}
          </details>
        );
      })}
      <div className="bottom-bar">
        <button className="btn secondary grow" onClick={onDone}>ביטול</button>
        <button className="btn primary grow" onClick={save}>שמירת השינויים</button>
      </div>
    </div>
  );
}
