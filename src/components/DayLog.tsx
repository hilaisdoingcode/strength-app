import { useState } from 'react';
import { useStore } from '../store';
import { Sheet, Stepper } from './ui';
import { CardioSheet } from './CardioSheet';
import { MeasureSheet } from '../screens/Body';
import { MEASURES, upsertByDate } from '../logic/body';
import { addDays, normalizePeriods, toDay } from '../logic/cycle';
import { fmtDayName, fmtNum } from '../logic/format';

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
    onDone?.();
  };
  return (
    <div className="entry">
      <Stepper value={kg} step={0.1} label="ק״ג" onChange={(v) => { setKg(v); setSaved(false); }} />
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {existing && <button className="btn ghost small" onClick={remove}>מחיקת השקילה</button>}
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
    onDone?.();
  };
  return (
    <div className="entry">
      <div className="nutri-row">
        <Stepper value={kcal} step={50} label="קלוריות" onChange={(v) => { setKcal(v); setSaved(false); }} />
        <Stepper value={protein} step={5} label="חלבון (גרם)" onChange={(v) => { setProtein(v); setSaved(false); }} />
      </div>
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {existing && <button className="btn ghost small" onClick={remove}>מחיקת הרישום</button>}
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

function HealthEntry({ date, onDone }: { date: string; onDone?: () => void }) {
  const { data, get, patch } = useStore();
  const h = data.body.health;
  const rhr = h.rhr.find((x) => x.date === date);
  const ex = (h.ex ?? []).find((x) => x.date === date);
  const [bpm, setBpm] = useState(rhr?.bpm ?? h.rhr[h.rhr.length - 1]?.bpm ?? 62);
  const [min, setMin] = useState(ex?.min ?? 30);
  // only what existed or was actually changed is saved (no made-up values)
  const [touched, setTouched] = useState({ bpm: false, min: false });
  const keepBpm = !!rhr || touched.bpm;
  const keepMin = !!ex || touched.min;
  const save = () => {
    const body = get().body;
    let r = body.health.rhr;
    let e = body.health.ex ?? [];
    if (keepBpm) r = upsertByDate(r, { date, bpm, manual: true });
    if (keepMin) e = upsertByDate(e, { date, min, manual: true });
    patch({ body: { ...body, health: { ...body.health, rhr: r, ex: e } } });
    onDone?.();
  };
  const reset = () => {
    const body = get().body;
    patch({
      body: {
        ...body,
        health: { ...body.health, rhr: body.health.rhr.filter((x) => x.date !== date), ex: (body.health.ex ?? []).filter((x) => x.date !== date) },
      },
    });
    onDone?.();
  };
  const manual = rhr?.manual || ex?.manual;
  return (
    <div className="entry">
      <p className="muted small-text">
        בדרך כלל אלה מגיעים מהייבוא מ-Health. מה שתשמרי כאן נשמר כתיקון ידני, והייבוא לא ישנה אותו.
      </p>
      <div className="nutri-row">
        <Stepper value={bpm} step={1} label={`דופק במנוחה${keepBpm ? '' : ' (לא נרשם)'}`} onChange={(v) => { setBpm(v); setTouched((t) => ({ ...t, bpm: true })); }} />
        <Stepper value={min} step={5} label={`דקות פעילות${keepMin ? '' : ' (לא נרשם)'}`} onChange={(v) => { setMin(v); setTouched((t) => ({ ...t, min: true })); }} />
      </div>
      <button className="btn primary" disabled={!keepBpm && !keepMin} onClick={save}>{rhr || ex ? 'עדכון' : 'שמירה'}</button>
      {manual && (
        <button className="btn ghost small" onClick={reset}>
          ביטול התיקון (הייבוא הבא ימלא מהשעון)
        </button>
      )}
      {manual && <p className="muted small-text center">✍️ היום הזה תוקן ידנית.</p>}
    </div>
  );
}

type Open = 'weight' | 'food' | 'measure' | 'cardio' | 'health' | null;

/** Under the diary calendar: every metric of one day, each opening its own form. */
export function DayPanel({ date }: { date: string }) {
  const { data } = useStore();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const b = data.body;
  const w = b.weights.find((x) => x.date === date);
  const f = b.intake.find((x) => x.date === date);
  const m = b.measurements.find((x) => x.date === date);
  const rhr = b.health.rhr.find((x) => x.date === date);
  const ex = (b.health.ex ?? []).find((x) => x.date === date);
  const label = dayLabel(date);
  const row = (key: Open, icon: string, name: string, value: string | null) => (
    <button className={`metric-row${value ? ' has' : ''}`} onClick={() => setOpen(key)}>
      <span className="metric-icon">{icon}</span>
      <span className="metric-name">{name}</span>
      <span className="metric-val">{value ?? '+ הוספה'}</span>
    </button>
  );
  return (
    <div className="card day-panel">
      <div className="card-title">✏️ רישום ועדכון</div>
      {row('weight', '⚖️', 'משקל', w ? `${fmtNum(w.kg)} ק״ג` : null)}
      {row('food', '🍽️', 'תזונה', f ? [f.kcal != null ? `${f.kcal} קל׳` : '', f.protein != null ? `${f.protein} גר׳ חלבון` : ''].filter(Boolean).join(' · ') : null)}
      {row('measure', '📏', 'מימדי גוף', m ? MEASURES.filter((x) => m.values[x.key] != null).map((x) => fmtNum(m.values[x.key]!)).join(' · ') : null)}
      {row('cardio', '🏃‍♀️', 'אירובי / פילאטיס', null)}
      {row('health', '⌚', 'דופק ודקות פעילות', rhr || ex ? [rhr ? `❤️ ${rhr.bpm}` : '', ex ? `${ex.min} דק׳` : '', rhr?.manual || ex?.manual ? '✍️' : ''].filter(Boolean).join(' · ') : null)}
      <div className="metric-row static">
        <span className="metric-icon">🌸</span>
        <span className="metric-name">מחזור</span>
      </div>
      <CycleEntry date={date} />
      <p className="muted small-text">אימוני כוח נרשמים מהמסך הראשי. לחיצה על אימון ביומן פותחת אותו לצפייה ועריכה.</p>

      <Sheet open={open === 'weight'} onClose={close} title={`משקל · ${label}`}>
        <div className="custom-form"><WeightEntry key={date} date={date} onDone={close} /></div>
      </Sheet>
      <Sheet open={open === 'food'} onClose={close} title={`תזונה · ${label}`}>
        <div className="custom-form"><FoodEntry key={date} date={date} onDone={close} /></div>
      </Sheet>
      <Sheet open={open === 'health'} onClose={close} title={`מהשעון · ${label}`}>
        <div className="custom-form"><HealthEntry key={date} date={date} onDone={close} /></div>
      </Sheet>
      {open === 'measure' && <MeasureSheet date={date} onClose={close} />}
      <CardioSheet open={open === 'cardio'} date={date} onClose={close} />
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
