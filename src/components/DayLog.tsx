import { useState } from 'react';
import { useStore } from '../store';
import { Header, Sheet, Stepper } from './ui';
import { CardioSheet } from './CardioSheet';
import { MeasureSheet } from '../screens/Body';
import { CARDIO_TYPES, MEASURES, upsertByDate } from '../logic/body';
import { addDays, normalizePeriods, toDay } from '../logic/cycle';
import { fmtDayName, fmtNum } from '../logic/format';
import type { CardioLog } from '../types';

/** Short date label: "היום", "אתמול" or the full day name. */
export const dayLabel = (d: string) => (d === toDay() ? 'היום' : d === addDays(toDay(), -1) ? 'אתמול' : fmtDayName(d));

export function WeightEntry({ date, onDone }: { date: string; onDone?: () => void }) {
  const { data, get, patch } = useStore();
  const w = data.body.weights;
  const existing = w.find((x) => x.date === date);
  const before = [...w].filter((x) => x.date <= date).pop() ?? w[w.length - 1];
  const [kg, setKg] = useState(existing?.kg ?? before?.kg ?? 65);
  const [saved, setSaved] = useState(false);
  const save = () => {
    const body = get().body;
    patch({ body: { ...body, weights: upsertByDate(body.weights, { date, kg }) } });
    setSaved(true);
    onDone?.();
  };
  const remove = () => {
    const body = get().body;
    patch({ body: { ...body, weights: body.weights.filter((x) => x.date !== date) } });
    setSaved(false);
  };
  return (
    <div className="entry">
      <Stepper value={kg} step={0.1} label="ק״ג" onChange={(v) => { setKg(v); setSaved(false); }} />
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {existing && !onDone && <button className="btn ghost small" onClick={remove}>מחיקת השקילה</button>}
    </div>
  );
}

export function FoodEntry({ date, onDone }: { date: string; onDone?: () => void }) {
  const { data, get, patch } = useStore();
  const intake = data.body.intake;
  const existing = intake.find((x) => x.date === date);
  const lastK = [...intake].reverse().find((x) => x.kcal != null)?.kcal;
  const lastP = [...intake].reverse().find((x) => x.protein != null)?.protein;
  const [kcal, setKcal] = useState(existing?.kcal ?? lastK ?? 1600);
  const [protein, setProtein] = useState(existing?.protein ?? lastP ?? 100);
  const [saved, setSaved] = useState(false);
  const save = () => {
    const body = get().body;
    patch({ body: { ...body, intake: upsertByDate(body.intake, { date, kcal, protein }) } });
    setSaved(true);
    onDone?.();
  };
  const remove = () => {
    const body = get().body;
    patch({ body: { ...body, intake: body.intake.filter((x) => x.date !== date) } });
    setSaved(false);
  };
  return (
    <div className="entry">
      <div className="nutri-row">
        <Stepper value={kcal} step={50} label="קלוריות" onChange={(v) => { setKcal(v); setSaved(false); }} />
        <Stepper value={protein} step={5} label="חלבון (גרם)" onChange={(v) => { setProtein(v); setSaved(false); }} />
      </div>
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {existing && !onDone && <button className="btn ghost small" onClick={remove}>מחיקת הרישום</button>}
    </div>
  );
}

function MeasureEntry({ date }: { date: string }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const m = data.body.measurements.find((x) => x.date === date);
  return (
    <div className="entry">
      {m ? (
        <p className="small-text">
          {MEASURES.filter((x) => m.values[x.key] != null).map((x) => `${x.label}: ${fmtNum(m.values[x.key]!)}`).join(' · ')}
        </p>
      ) : (
        <p className="muted small-text">אין מדידה ביום הזה.</p>
      )}
      <button className="btn" onClick={() => setOpen(true)}>{m ? 'עדכון המדידה' : '+ מדידה ביום הזה'}</button>
      {open && <MeasureSheet date={date} onClose={() => setOpen(false)} />}
    </div>
  );
}

function CardioEntry({ date }: { date: string }) {
  const { data } = useStore();
  const [edit, setEdit] = useState<CardioLog | undefined>();
  const [adding, setAdding] = useState(false);
  const list = data.body.cardio.filter((c) => c.date === date);
  return (
    <div className="entry">
      {list.map((c) => {
        const t = CARDIO_TYPES.find((x) => x.value === c.type);
        return (
          <button key={c.id} className="link-row" onClick={() => setEdit(c)}>
            <span>{t?.icon} {t?.label} · {c.minutes} דקות{c.kcal ? ` · 🔥 ${c.kcal}` : ''}</span>
            <span aria-hidden>✎</span>
          </button>
        );
      })}
      <button className="btn" onClick={() => setAdding(true)}>+ אירובי / פילאטיס ביום הזה</button>
      <CardioSheet open={adding} date={date} onClose={() => setAdding(false)} />
      <CardioSheet open={!!edit} edit={edit} onClose={() => setEdit(undefined)} />
    </div>
  );
}

function CycleEntry({ date }: { date: string }) {
  const { data, get, patch } = useStore();
  const periods = normalizePeriods(data.body.periods);
  const ends = data.body.periodEnds;
  const started = periods.includes(date);
  // the period this day could end: the latest start before it, within 10 days
  const start = [...periods].filter((p) => p < date && p >= addDays(date, -10)).pop();
  const endsHere = !!start && ends[start] === date;
  const toggleStart = () => {
    const body = get().body;
    const e = { ...body.periodEnds };
    if (started) delete e[date];
    patch({ body: { ...body, periodEnds: e, periods: started ? body.periods.filter((p) => p !== date) : normalizePeriods([...body.periods, date]) } });
  };
  const toggleEnd = () => {
    if (!start) return;
    const body = get().body;
    const e = { ...body.periodEnds };
    if (endsHere) delete e[start];
    else e[start] = date;
    patch({ body: { ...body, periodEnds: e } });
  };
  return (
    <div className="entry row-2">
      <button className={`btn small ${started ? 'ghost' : 'soft'}`} onClick={toggleStart}>
        {started ? '✓ התחיל ביום הזה (ביטול)' : 'המחזור התחיל ביום הזה'}
      </button>
      {start && !started && (
        <button className={`btn small ${endsHere ? 'ghost' : 'soft'}`} onClick={toggleEnd}>
          {endsHere ? '✓ נגמר ביום הזה (ביטול)' : 'המחזור נגמר ביום הזה'}
        </button>
      )}
    </div>
  );
}

function HealthEntry({ date }: { date: string }) {
  const { data, get, patch } = useStore();
  const h = data.body.health;
  const rhr = h.rhr.find((x) => x.date === date);
  const ex = (h.ex ?? []).find((x) => x.date === date);
  const [bpm, setBpm] = useState(rhr?.bpm ?? h.rhr[h.rhr.length - 1]?.bpm ?? 62);
  const [min, setMin] = useState(ex?.min ?? 30);
  const [saved, setSaved] = useState(false);
  const [show, setShow] = useState(!!rhr || !!ex);
  if (!show) return <button className="btn ghost small" onClick={() => setShow(true)}>+ דופק במנוחה / דקות פעילות (בדרך כלל מגיעים מהייבוא)</button>;
  const save = () => {
    const body = get().body;
    patch({
      body: {
        ...body,
        health: { ...body.health, rhr: upsertByDate(body.health.rhr, { date, bpm }), ex: upsertByDate(body.health.ex ?? [], { date, min }) },
      },
    });
    setSaved(true);
  };
  return (
    <div className="entry">
      <div className="nutri-row">
        <Stepper value={bpm} step={1} label="דופק במנוחה" onChange={(v) => { setBpm(v); setSaved(false); }} />
        <Stepper value={min} step={5} label="דקות פעילות" onChange={(v) => { setMin(v); setSaved(false); }} />
      </div>
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : rhr || ex ? 'עדכון' : 'שמירה'}</button>
    </div>
  );
}

/** One day, every metric: pick a date and add or fix anything for it. */
export function DayLog({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const today = toDay();
  const [date, setDate] = useState(today);
  const strength = data.sessions.filter((s) => toDay(new Date(s.startedAt)) === date);
  return (
    <div className="page">
      <Header title="יומן כללי" sub="רישום ותיקון של כל מדד, בכל תאריך" onBack={onBack} />
      <div className="card">
        <div className="chips">
          {[0, 1, 2].map((i) => {
            const d = addDays(today, -i);
            return (
              <button key={d} className={`chip${date === d ? ' on' : ''}`} onClick={() => setDate(d)}>
                {i === 0 ? 'היום' : i === 1 ? 'אתמול' : 'שלשום'}
              </button>
            );
          })}
        </div>
        <label className="field">
          <span>תאריך</span>
          <input className="text-input" type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <div className="day-title">{fmtDayName(date)}</div>
      </div>
      <div key={date} className="list">
        <div className="card body-card">
          <div className="card-title">⚖️ משקל</div>
          <WeightEntry date={date} />
        </div>
        <div className="card body-card">
          <div className="card-title">🍽️ תזונה</div>
          <FoodEntry date={date} />
        </div>
        <div className="card body-card">
          <div className="card-title">📏 מימדי גוף</div>
          <MeasureEntry date={date} />
        </div>
        <div className="card body-card">
          <div className="card-title">🏃‍♀️ אירובי / פילאטיס</div>
          <CardioEntry date={date} />
        </div>
        <div className="card body-card">
          <div className="card-title">🌸 מחזור</div>
          <CycleEntry date={date} />
        </div>
        <div className="card body-card">
          <div className="card-title">⌚ מהשעון</div>
          <HealthEntry date={date} />
        </div>
        <p className="muted small-text center">
          {strength.length
            ? `אימוני כוח ביום הזה: ${strength.map((s) => s.workoutId).join(', ')} (עריכה דרך "היסטוריה").`
            : 'אימוני כוח נרשמים מהמסך הראשי, ואפשר לערוך אותם ב"היסטוריה".'}
        </p>
      </div>
    </div>
  );
}

/** Quick log for today from Home (weight or food). */
export function QuickSheet({ kind, onClose }: { kind: 'weight' | 'food' | null; onClose: () => void }) {
  const today = toDay();
  return (
    <Sheet open={!!kind} onClose={onClose} title={kind === 'weight' ? 'משקל היום' : 'יומן תזונה, היום'}>
      <div className="custom-form">
        {kind === 'weight' && <WeightEntry date={today} onDone={onClose} />}
        {kind === 'food' && (
          <>
            <p className="muted small-text">מעתיקים את הסיכום היומי מאפליקציית {'\u2066Lose It!\u2069'}.</p>
            <FoodEntry date={today} onDone={onClose} />
          </>
        )}
      </div>
    </Sheet>
  );
}
