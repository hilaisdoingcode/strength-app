import { useState } from 'react';
import type { CardioLog, Session } from '../types';
import { useStore } from '../store';
import { fmtDayName, fmtNum } from '../logic/format';
import { cardioLabel } from '../logic/body';
import { addDays, averagePeriodLength, normalizePeriods, periodDays, toDay } from '../logic/cycle';
import { Header, Segmented } from '../components/ui';
import { CardioSheet } from '../components/CardioSheet';
import { DayPanel } from '../components/DayLog';

type Item = { kind: 'strength'; date: string; s: Session } | { kind: 'cardio'; date: string; c: CardioLog };
type Mode = 'list' | 'calendar';

const monthName = (month: string) => new Date(`${month}-15T12:00:00`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
const WEEKDAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

/** Remembered while the app is open, so coming back from a workout keeps the same view. */
const memory: { mode: Mode; month?: string; day?: string } = { mode: 'calendar' };

/** Open the diary on today's month and day (from the Home button). */
export function openDiaryOn(day = toDay()) {
  memory.mode = 'calendar';
  memory.month = day.slice(0, 7);
  memory.day = day;
}

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function History({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useStore();
  const [edit, setEdit] = useState<CardioLog | undefined>();
  const [mode, setModeState] = useState<Mode>(memory.mode);
  const setMode = (m: Mode) => {
    memory.mode = m;
    setModeState(m);
  };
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
              {fmtDayName(c.date)} · {c.minutes} דקות{c.kcal ? ` · 🔥 ${c.kcal}` : ''}{c.km ? ` · ${fmtNum(c.km)} ק״מ` : ''}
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
      <Header title="יומן" />
      <Segmented<Mode>
        options={[
          { value: 'calendar', label: '📅 חודשי' },
          { value: 'list', label: '📋 רשימת אימונים' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'calendar' ? (
        <Calendar items={items} row={row} />
      ) : (
        <>
          {items.length === 0 && <p className="muted center">עוד אין אימונים שמורים. אחרי האימון הראשון הם יופיעו כאן.</p>}
          <div className="list">
            {items.flatMap((it, i) => {
              const month = it.date.slice(0, 7);
              const newMonth = i === 0 || items[i - 1].date.slice(0, 7) !== month;
              return newMonth ? [<div key={`m-${month}`} className="month-head">{monthName(month)}</div>, row(it)] : [row(it)];
            })}
          </div>
        </>
      )}
      <CardioSheet open={!!edit} edit={edit} onClose={() => setEdit(undefined)} />
    </div>
  );
}

/** Month grid (Sunday first): workouts as colored letters, cardio/pilates as icons, period days tinted. */
function Calendar({ items, row }: { items: Item[]; row: (it: Item) => React.ReactNode }) {
  const { data } = useStore();
  const today = toDay();
  const [month, setMonthState] = useState(memory.month ?? today.slice(0, 7));
  const [day, setDayState] = useState(memory.day ?? today);
  const setMonth = (m: string) => {
    memory.month = m;
    setMonthState(m);
  };
  const setDay = (d: string) => {
    memory.day = d;
    setDayState(d);
  };

  const byDay = new Map<string, Item[]>();
  for (const it of [...items].reverse()) byDay.set(it.date, [...(byDay.get(it.date) ?? []), it]);

  // period days: marked start→end, or the average length (not past today)
  const period = new Set<string>();
  const avg = averagePeriodLength(data.body.periods, data.body.periodEnds);
  for (const start of normalizePeriods(data.body.periods)) {
    const n = periodDays(start, data.body.periodEnds) ?? avg;
    for (let i = 0; i < n; i++) {
      const d = addDays(start, i);
      if (d > today) break;
      period.add(d);
    }
  }

  const has = {
    w: new Set(data.body.weights.map((x) => x.date)),
    f: new Set(data.body.intake.map((x) => x.date)),
    m: new Set(data.body.measurements.map((x) => x.date)),
  };
  const first = `${month}-01`;
  const startPad = new Date(`${first}T12:00:00`).getDay(); // 0 = Sunday
  const daysInMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: startPad }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];
  const monthItems = items.filter((it) => it.date.startsWith(month));
  const strength = monthItems.filter((it) => it.kind === 'strength').length;
  const other = monthItems.length - strength;
  const selected = byDay.get(day) ?? [];

  return (
    <div className="calendar">
      <div className="cal-head">
        <button className="icon-btn" aria-label="החודש הקודם" onClick={() => setMonth(shiftMonth(month, -1))}>›</button>
        <div className="cal-title">
          <strong>{monthName(month)}</strong>
          <span className="muted">
            {strength} אימוני כוח{other ? ` · ${other} אירובי/פילאטיס` : ''}
          </span>
        </div>
        <button className="icon-btn" aria-label="החודש הבא" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= today.slice(0, 7)}>‹</button>
      </div>
      <div className="cal-grid card">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-wd">{w}</div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={`p${i}`} />;
          const its = byDay.get(d) ?? [];
          const cls = ['cal-day', d === today ? 'today' : '', d === day ? 'sel' : '', period.has(d) ? 'period' : '', d > today ? 'future' : ''].join(' ');
          return (
            <button key={d} className={cls} onClick={() => setDay(d)} disabled={d > today} aria-label={fmtDayName(d)}>
              <span className="cal-num">{Number(d.slice(8))}</span>
              <span className="cal-marks">
                {its.map((it) =>
                  it.kind === 'strength' ? (
                    <span key={it.s.id} className={`cal-w w-${it.s.workoutId}`}>{it.s.workoutId}</span>
                  ) : (
                    <span key={it.c.id} className="cal-c">{cardioLabel(it.c.type).icon}</span>
                  ),
                )}
              </span>
              <span className="cal-dots">
                {has.w.has(d) && <i className="dot-w" />}
                {has.f.has(d) && <i className="dot-f" />}
                {has.m.has(d) && <i className="dot-m" />}
              </span>
            </button>
          );
        })}
      </div>
      <p className="cal-legend muted">
        <span><i className="dot-w" /> משקל</span>
        <span><i className="dot-f" /> תזונה</span>
        <span><i className="dot-m" /> מדידות</span>
        {period.size > 0 && <span><i className="cal-swatch" /> מחזור</span>}
      </p>
      <div className="month-head">{fmtDayName(day)}</div>
      {selected.length > 0 && <div className="list">{selected.map((it) => row(it))}</div>}
      <DayPanel key={day} date={day} />
    </div>
  );
}
