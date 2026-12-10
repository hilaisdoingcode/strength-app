import { useState } from 'react';
import { useStore } from '../store';
import { blockLabel, DIFFICULTY_LABELS, fmtDayName, targetText } from '../logic/format';
import { describeSets, lastLogFor } from '../logic/records';
import { ExerciseEditor } from '../components/ExerciseEditor';
import { Header, Sheet, Stepper } from '../components/ui';
import { Glitter } from '../components/Glitter';
import { themeOf } from '../logic/theme';
import { EditSession } from './EditSession';
import { deleteSession } from '../logic/session';

export function SessionView({ sessionId, fresh, onClose }: { sessionId: string; fresh?: boolean; onClose: () => void }) {
  const { data, get, patch, addSession, removeSession } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [editAll, setEditAll] = useState(false);
  const s = data.sessions.find((x) => x.id === sessionId);
  if (!s) return null;
  if (editAll) return <EditSession session={s} onDone={() => setEditAll(false)} />;

  const remove = () => {
    if (!confirm('למחוק את האימון הזה? אי אפשר לבטל את המחיקה.')) return;
    const r = deleteSession(get(), s.id);
    removeSession(s.id);
    patch({ states: r.states, meta: r.meta });
    onClose();
  };
  const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
  const minutes = s.endedAt ? Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60000) : 0;
  const done = s.exercises.filter((e) => e.status === 'done');
  const skipped = s.exercises.filter((e) => e.status === 'skipped');
  const prs = done.flatMap((e) => (e.result?.prs ?? []).map((p) => ({ name: data.program.exercises[e.exerciseId].name, p })));
  const sets = done.reduce((n, e) => n + e.sets.filter((x) => x.done && x.kind === 'work').length + (e.free ?? []).reduce((m, f) => m + f.sets.filter((x) => x.done).length, 0), 0);

  return (
    <div className={`page with-bottom-bar w-${s.workoutId}`}>
      {fresh && <Glitter />}
      <Header title={fresh ? `כל הכבוד! ${themeOf(data.meta.theme).mark}` : `אימון ${s.workoutId} · ${wo.name}`} sub={fmtDayName(s.startedAt)} onBack={fresh ? undefined : onClose} />

      <div className="card stats">
        <div><strong>{minutes}</strong><span>דקות</span></div>
        <div><strong>{done.length}</strong><span>תרגילים</span></div>
        <div><strong>{sets}</strong><span>סטים</span></div>
      </div>

      {prs.length > 0 && (
        <div className="card pr-card pop">
          <div className="sparkles" aria-hidden>✨🏆✨</div>
          <h3>{prs.length === 1 ? 'שיא אישי חדש!' : `${prs.length} שיאים אישיים חדשים!`}</h3>
          {prs.map((x, i) => (
            <div key={i} className="pr-line"><strong>{x.name}</strong> · {x.p}</div>
          ))}
        </div>
      )}

      {done.map((log) => {
        const def = data.program.exercises[log.exerciseId];
        const latest = lastLogFor(data.sessions, def.id)?.session.id === s.id;
        const next = latest ? data.states[def.id]?.blocks : log.result?.next;
        const reasons = latest ? data.states[def.id]?.reasons : log.result?.reasons;
        return (
          <div key={log.slotId} className="card sum-card">
            <div className="sum-head">
              <div className="ex-name">
                {def.name}
                {def.variantLabel && <span className="ex-variant"> · {def.variantLabel}</span>}
              </div>
              {log.difficulty && <span className={`diff-chip d${log.difficulty}`}>קושי {log.difficulty} · {DIFFICULTY_LABELS[log.difficulty]}</span>}
            </div>
            {describeSets(def, log).map((l, i) => (
              <div key={i} className="last-line">{l}</div>
            ))}
            {log.note && <div className="note-line">📝 {log.note}</div>}
            {def.kind !== 'free' && next && (
              <div className="next">
                <div className="next-title">בפעם הבאה</div>
                {next.map((b) => (
                  <div key={b.id} className="next-line">
                    {next.length > 1 && def.kind !== 'pullup' && blockLabel(b) ? `${blockLabel(b)}: ` : ''}
                    {targetText(def, b)}
                  </div>
                ))}
                {reasons?.length ? <div className="why">💡 {reasons.join(' ')}</div> : null}
                {latest && (
                  <button className="mini-btn" onClick={() => setEditing(def.id)}>✎ שינוי ידני</button>
                )}
              </div>
            )}
          </div>
        );
      })}

      <div className="card kcal-card">
        <Stepper value={s.kcal ?? 0} step={10} label="🔥 קלוריות שנשרפו (מהשעון, לא חובה)" onChange={(v) => addSession({ ...s, kcal: v > 0 ? v : undefined })} />
        {s.protected && <p className="muted small-text">🌸 האימון היה בחלון שלפני/בזמן מחזור, אז תוצאה חלשה לא הורידה משקל.</p>}
      </div>

      <div className="session-actions">
        <button className="btn soft small" onClick={() => setEditAll(true)}>✎ עריכת האימון</button>
        <button className="btn ghost small danger" onClick={remove}>🗑 מחיקת האימון</button>
      </div>

      {skipped.length > 0 && (
        <p className="muted center">דולגו: {skipped.map((e) => data.program.exercises[e.exerciseId].name).join(', ')}</p>
      )}

      <div className="bottom-bar">
        <button className="btn primary grow" onClick={onClose}>{fresh ? 'סיום' : 'חזרה'}</button>
      </div>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing ? `שינוי ידני · ${data.program.exercises[editing].name}` : ''}>
        {editing && <ExerciseEditor exerciseId={editing} />}
      </Sheet>
    </div>
  );
}
