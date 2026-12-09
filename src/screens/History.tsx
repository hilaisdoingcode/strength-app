import { useStore } from '../store';
import { fmtDayName } from '../logic/format';
import { Header } from '../components/ui';

export function History({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useStore();
  const list = [...data.sessions].reverse();
  return (
    <div className="page">
      <Header title="היסטוריה" />
      {list.length === 0 && <p className="muted center">עוד אין אימונים שמורים. אחרי האימון הראשון הם יופיעו כאן.</p>}
      <div className="list">
        {list.map((s) => {
          const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
          const done = s.exercises.filter((e) => e.status === 'done').length;
          const prs = s.exercises.reduce((n, e) => n + (e.result?.prs.length ?? 0), 0);
          return (
            <button key={s.id} className={`card hist-card w-${s.workoutId}`} onClick={() => onOpen(s.id)}>
              <span className="hero-letter small">{s.workoutId}</span>
              <span className="hist-main">
                <span className="ex-name">{wo.name}</span>
                <span className="ex-sub">{fmtDayName(s.startedAt)} · {done} תרגילים{prs ? ` · 🏆 ${prs}` : ''}</span>
              </span>
              <span className="muted">‹</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
