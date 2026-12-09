import { useState } from 'react';
import type { CardioLog, Session } from '../types';
import { useStore } from '../store';
import { fmtDayName, fmtNum } from '../logic/format';
import { cardioLabel } from '../logic/body';
import { toDay } from '../logic/cycle';
import { Header } from '../components/ui';
import { CardioSheet } from '../components/CardioSheet';

type Item = { kind: 'strength'; date: string; s: Session } | { kind: 'cardio'; date: string; c: CardioLog };

const monthName = (month: string) => new Date(`${month}-15T12:00:00`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });

export function History({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useStore();
  const [edit, setEdit] = useState<CardioLog | undefined>();
  const items: Item[] = [
    ...data.sessions.map((s): Item => ({ kind: 'strength', date: toDay(new Date(s.startedAt)), s })),
    ...data.body.cardio.map((c): Item => ({ kind: 'cardio', date: c.date, c })),
  ].sort((a, b) => (b.date === a.date ? (b.kind === 'strength' ? 1 : -1) : b.date.localeCompare(a.date)));

  const row = (it: Item) => {
    if (it.kind === 'cardio') {
      const c = it.c;
      const t = cardioLabel(c.type);
      return (
        <button key={c.id} className="card hist-card cardio" onClick={() => setEdit(c)}>
          <span className="hero-letter small">{t.icon}</span>
          <span className="hist-main">
            <span className="ex-name">{t.label}</span>
            <span className="ex-sub">
              {fmtDayName(`${c.date}T12:00:00`)} · {c.minutes} דקות{c.kcal ? ` · 🔥 ${c.kcal}` : ''}{c.km ? ` · ${fmtNum(c.km)} ק״מ` : ''}
            </span>
          </span>
          <span className="muted">✎</span>
        </button>
      );
    }
    const s = it.s;
    const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
    const done = s.exercises.filter((e) => e.status === 'done').length;
    const prs = s.exercises.reduce((n, e) => n + (e.result?.prs.length ?? 0), 0);
    return (
      <button key={s.id} className={`card hist-card w-${s.workoutId}`} onClick={() => onOpen(s.id)}>
        <span className="hero-letter small">{s.workoutId}</span>
        <span className="hist-main">
          <span className="ex-name">{wo.name}</span>
          <span className="ex-sub">
            {fmtDayName(s.startedAt)} · {done} תרגילים{prs ? ` · 🏆 ${prs}` : ''}{s.kcal ? ` · 🔥 ${s.kcal}` : ''}{s.protected ? ' · 🌸' : ''}
          </span>
        </span>
        <span className="muted">‹</span>
      </button>
    );
  };

  return (
    <div className="page">
      <Header title="היסטוריה" />
      {items.length === 0 && <p className="muted center">עוד אין אימונים שמורים. אחרי האימון הראשון הם יופיעו כאן.</p>}
      <div className="list">
        {items.flatMap((it, i) => {
          const month = it.date.slice(0, 7);
          const newMonth = i === 0 || items[i - 1].date.slice(0, 7) !== month;
          return newMonth ? [<div key={`m-${month}`} className="month-head">{monthName(month)}</div>, row(it)] : [row(it)];
        })}
      </div>
      <CardioSheet open={!!edit} edit={edit} onClose={() => setEdit(undefined)} />
    </div>
  );
}
