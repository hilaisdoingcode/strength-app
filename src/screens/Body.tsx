import { useState } from 'react';
import type { CardioLog, MeasureKey, Measurement } from '../types';
import { useStore } from '../store';
import { Header, Sheet, Stepper } from '../components/ui';
import { LineChart } from '../components/LineChart';
import { CardioSheet } from '../components/CardioSheet';
import { CycleButtons } from '../components/CycleButtons';
import { cardioLabel, daysSinceMeasure, MEASURES, measureChanges, movingAverage, trendOver, upsertByDate } from '../logic/body';
import { addDays, averageCycleLength, averagePeriodLength, cycleOn, normalizePeriods, periodDays, phaseNote, toDay } from '../logic/cycle';
import { fmtNum } from '../logic/format';

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
/** '+0.5' / '−0.5', kept left-to-right inside Hebrew text. */
const signed = (n: number) => `⁦${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNum(Math.abs(n))}⁩`;

export function Body() {
  return (
    <div className="page">
      <Header title="גוף" />
      <CycleCard />
      <WeightCard />
      <MeasureCard />
      <CaloriesCard />
      <CardioCard />
    </div>
  );
}

// ---------- weight ----------
function WeightCard() {
  const { data, get, patch } = useStore();
  const today = toDay();
  const w = data.body.weights;
  const todays = w.find((x) => x.date === today);
  const last = w[w.length - 1];
  const [kg, setKg] = useState(todays?.kg ?? last?.kg ?? 65);
  const [saved, setSaved] = useState(false);
  const ma = movingAverage(w);
  const t7 = trendOver(w, 7);
  const t30 = trendOver(w, 30);
  const recent = w.filter((x) => x.date >= addDays(today, -90));
  const recentMa = ma.filter((x) => x.date >= addDays(today, -90));
  const cyc = cycleOn(data.body.periods, today, data.body.periodEnds);

  const save = () => {
    const body = get().body;
    patch({ body: { ...body, weights: upsertByDate(body.weights, { date: today, kg }) } });
    setSaved(true);
  };

  return (
    <div className="card body-card">
      <div className="card-title">⚖️ משקל גוף</div>
      <div className="inline-entry">
        <Stepper value={kg} step={0.1} label="ק״ג היום" onChange={(v) => { setKg(v); setSaved(false); }} />
        <button className="btn primary" onClick={save}>{saved || (todays && todays.kg === kg) ? '✓ נשמר' : todays ? 'עדכון' : 'שמירה'}</button>
      </div>
      {ma.length > 0 && (
        <div className="trend-row">
          <div><span className="muted">ממוצע 7 ימים</span><strong>{fmtNum(ma[ma.length - 1].kg)}</strong></div>
          {t7 != null && <div><span className="muted">שבוע</span><strong className={t7 < 0 ? 'down' : t7 > 0 ? 'up' : ''}>{signed(t7)}</strong></div>}
          {t30 != null && <div><span className="muted">חודש</span><strong className={t30 < 0 ? 'down' : t30 > 0 ? 'up' : ''}>{signed(t30)}</strong></div>}
        </div>
      )}
      {recent.length > 1 && (
        <>
          <LineChart
            series={[
              { points: recent.map((x) => ({ date: x.date, v: x.kg })), color: 'var(--pink)', dots: true },
              { points: recentMa.map((x) => ({ date: x.date, v: x.kg })), color: 'var(--pink-deep)', line: true, width: 3 },
            ]}
            bands={protectedBands(data.body.periods, data.body.periodEnds)}
          />
          <div className="legend">
            <span><i className="dot" style={{ background: 'var(--pink)' }} /> שקילה</span>
            <span><i className="bar" style={{ background: 'var(--pink-deep)' }} /> ממוצע 7 ימים</span>
            {data.body.periods.length > 0 && <span><i className="bar band" /> לפני/בזמן מחזור</span>}
          </div>
        </>
      )}
      <p className="gentle">
        🌱 המשקל היומי קופץ למעלה ולמטה וזה נורמלי לגמרי (מים, מלח, אוכל). מה שחשוב זה הקו של הממוצע.
        {cyc?.protected && ' עכשיו את בחלון שלפני/בזמן מחזור, ועלייה זמנית היא כנראה אגירת מים.'}
      </p>
    </div>
  );
}

/** Shaded spans on charts: the 7 days before each period + the first 5 days, and the predicted next one. */
export function protectedBands(periods: string[], ends: Record<string, string> = {}) {
  const p = normalizePeriods(periods);
  const avg = averagePeriodLength(p, ends);
  const bands = p.map((d) => ({ from: addDays(d, -7), to: addDays(d, (periodDays(d, ends) ?? avg) - 1) }));
  if (p.length) {
    const next = addDays(p[p.length - 1], averageCycleLength(p));
    bands.push({ from: addDays(next, -7), to: addDays(next, avg - 1) });
  }
  return bands;
}

// ---------- measurements ----------
function MeasureCard() {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const ms = data.body.measurements;
  const changes = measureChanges(ms);
  const since = daysSinceMeasure(ms, toDay());
  const last = ms[ms.length - 1];

  return (
    <div className="card body-card">
      <div className="card-title">📏 מדידות (ס״מ)</div>
      {since == null ? (
        <p className="muted">עוד אין מדידות. מומלץ פעם בשבוע, באותו יום ובאותה שעה (למשל בבוקר לפני אוכל).</p>
      ) : (
        <>
          <p className="muted small-text">
            מדידה אחרונה: {fmtDay(last.date)}
            {since >= 7 && <strong className="due"> · הגיע הזמן למדידה חדשה</strong>}
          </p>
          <table className="measure-table">
            <thead>
              <tr><th /><th>עכשיו</th><th>מהקודמת</th><th>מההתחלה</th></tr>
            </thead>
            <tbody>
              {changes.map((c) => (
                <tr key={c.key}>
                  <td>{MEASURES.find((m) => m.key === c.key)!.label}</td>
                  <td><strong>{c.value != null ? fmtNum(c.value) : '–'}</strong></td>
                  <td className={cls(c.sinceLast)}>{c.sinceLast != null ? signed(c.sinceLast) : ''}</td>
                  <td className={cls(c.sinceStart)}>{c.sinceStart != null ? signed(c.sinceStart) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <button className="btn" onClick={() => setOpen(true)}>+ מדידה חדשה</button>
      {open && <MeasureSheet onClose={() => setOpen(false)} last={last} />}
    </div>
  );
}

const cls = (n?: number) => (n == null || n === 0 ? '' : n < 0 ? 'down' : 'up');

function MeasureSheet({ onClose, last }: { onClose: () => void; last?: Measurement }) {
  const { get, patch } = useStore();
  const today = toDay();
  const existing = get().body.measurements.find((m) => m.date === today);
  const [vals, setVals] = useState<Partial<Record<MeasureKey, number>>>(existing?.values ?? last?.values ?? {});
  const defaults: Record<MeasureKey, number> = { waist: 70, hips: 100, thigh: 55, belly: 80, arm: 28 };

  const save = () => {
    const body = get().body;
    patch({ body: { ...body, measurements: upsertByDate(body.measurements, { date: today, values: vals }) } });
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title="מדידה חדשה">
      <div className="custom-form">
        <p className="muted small-text">הערכים מתחילים מהמדידה הקודמת. אפשר לדלג על מדידה ולא למלא אותה.</p>
        {MEASURES.map((m) =>
          vals[m.key] != null ? (
            <div key={m.key} className="measure-row">
              <Stepper value={vals[m.key]!} step={0.5} label={m.label} onChange={(v) => setVals({ ...vals, [m.key]: v })} />
              <button className="icon-btn" aria-label="בלי המדידה הזו" onClick={() => { const n = { ...vals }; delete n[m.key]; setVals(n); }}>✕</button>
            </div>
          ) : (
            <button key={m.key} className="btn ghost small" onClick={() => setVals({ ...vals, [m.key]: last?.values[m.key] ?? defaults[m.key] })}>
              + {m.label}
            </button>
          ),
        )}
        <button className="btn primary" disabled={!Object.keys(vals).length} onClick={save}>שמירה</button>
      </div>
    </Sheet>
  );
}

// ---------- cycle ----------
function CycleCard() {
  const { data, get, patch } = useStore();
  const [adding, setAdding] = useState(false);
  const [start, setStart] = useState(toDay());
  const [end, setEnd] = useState('');
  const [editEnd, setEditEnd] = useState<string | null>(null);
  const [endDate, setEndDate] = useState('');
  const periods = normalizePeriods(data.body.periods);
  const ends = data.body.periodEnds;
  const today = toDay();
  const cyc = cycleOn(periods, today, ends);
  const len = averageCycleLength(periods);
  const plen = averagePeriodLength(periods, ends);

  const save = (p: string[], e: Record<string, string>) => {
    const keep = normalizePeriods(p);
    const clean = Object.fromEntries(Object.entries(e).filter(([k, v]) => keep.includes(k) && v >= k));
    patch({ body: { ...get().body, periods: keep, periodEnds: clean } });
  };
  const setEndFor = (s: string, d: string) => {
    const e = { ...get().body.periodEnds };
    if (d) e[s] = d;
    else delete e[s];
    save(periods, e);
    setEditEnd(null);
  };

  return (
    <div className="card body-card">
      <div className="card-title">🌸 מחזור</div>
      {cyc ? (
        <p className="phase-line">{phaseNote(cyc)}</p>
      ) : (
        <p className="muted">עוד אין תאריכים. אפשר ללחוץ על הכפתור כשהמחזור מתחיל, או להוסיף את תאריך ההתחלה של המחזור האחרון (ואם את זוכרת, גם של הקודמים).</p>
      )}
      <CycleButtons />
      {periods.length > 0 && (
        <p className="muted small-text">
          אורך מחזור ממוצע: {len} ימים{periods.length < 2 ? ' (ברירת מחדל עד שיהיו עוד נתונים)' : ''} · ימי מחזור: {plen}
          {Object.keys(ends).length === 0 ? ' (ברירת מחדל עד שתסמני סיום)' : ''}
          {cyc && ` · המחזור הבא צפוי בערך ב-${fmtDay(cyc.nextDate)}`}
        </p>
      )}
      <div className="period-rows">
        {[...periods].reverse().slice(0, 8).map((p) => {
          const d = periodDays(p, ends);
          return (
            <div key={p} className="period-row">
              <span className="pr-dates">
                <strong>{fmtDay(p)}</strong>
                {ends[p] ? <> ← {fmtDay(ends[p])}{d ? <span className="muted"> ({d} ימים)</span> : null}</> : null}
              </span>
              {editEnd === p ? (
                <span className="pr-edit">
                  <input className="text-input" type="date" value={endDate} min={p} max={today} onChange={(e) => setEndDate(e.target.value)} />
                  <button className="mini-btn" onClick={() => setEndFor(p, endDate)}>שמירה</button>
                </span>
              ) : (
                <button className="mini-btn" onClick={() => { setEditEnd(p); setEndDate(ends[p] ?? (addDays(p, plen - 1) > today ? today : addDays(p, plen - 1))); }}>
                  {ends[p] ? 'שינוי סיום' : 'סימון סיום'}
                </button>
              )}
              <button className="icon-btn" aria-label="מחיקה" onClick={() => confirm(`למחוק את המחזור שהתחיל ב-${fmtDay(p)}?`) && save(periods.filter((x) => x !== p), ends)}>✕</button>
            </div>
          );
        })}
      </div>
      {adding ? (
        <div className="custom-form">
          <label className="field">
            <span>התחיל ב-</span>
            <input className="text-input" type="date" value={start} max={today} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field">
            <span>נגמר ב- (לא חובה)</span>
            <input className="text-input" type="date" value={end} min={start} max={today} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <button
            className="btn primary"
            onClick={() => {
              if (start) save([...periods, start], end && end >= start ? { ...ends, [start]: end } : ends);
              setAdding(false);
              setEnd('');
            }}
          >
            הוספה
          </button>
        </div>
      ) : (
        <button className="btn ghost small" onClick={() => setAdding(true)}>+ הוספת מחזור מהעבר</button>
      )}
      <p className="gentle">
        🌷 בשבוע שלפני המחזור ובימי המחזור עצמם, אימון חלש לא יוביל להורדת משקל. האפליקציה פשוט תחזור על אותו יעד.
      </p>
    </div>
  );
}

// ---------- calories and protein eaten ----------
function CaloriesCard() {
  const { data, get, patch } = useStore();
  const today = toDay();
  const [date, setDate] = useState(today);
  const intake = data.body.intake;
  const existing = intake.find((x) => x.date === date);
  const lastK = [...intake].reverse().find((x) => x.kcal != null)?.kcal;
  const lastP = [...intake].reverse().find((x) => x.protein != null)?.protein;
  const [kcal, setKcal] = useState(existing?.kcal ?? lastK ?? 1600);
  const [protein, setProtein] = useState(existing?.protein ?? lastP ?? 100);
  const [saved, setSaved] = useState(false);
  const week = intake.filter((x) => x.date > addDays(today, -7));
  const avgOf = (k: 'kcal' | 'protein') => {
    const v = week.map((x) => x[k]).filter((n): n is number => n != null);
    return v.length ? { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), n: v.length } : null;
  };
  const ak = avgOf('kcal');
  const ap = avgOf('protein');
  const lastW = data.body.weights[data.body.weights.length - 1]?.kg;

  const pick = (d: string) => {
    setDate(d);
    const e = get().body.intake.find((x) => x.date === d);
    if (e?.kcal != null) setKcal(e.kcal);
    if (e?.protein != null) setProtein(e.protein);
    setSaved(false);
  };
  const save = () => {
    const body = get().body;
    patch({ body: { ...body, intake: upsertByDate(body.intake, { date, kcal, protein }) } });
    setSaved(true);
  };
  const change = (f: (v: number) => void) => (v: number) => { f(v); setSaved(false); };

  return (
    <div className="card body-card">
      <div className="card-title">🍽️ תזונה</div>
      <p className="muted small-text">מעתיקים לכאן את הסיכום היומי מאפליקציית {'\u2066Lose It!\u2069'}, וזה ישמש בהמשך להמלצות.</p>
      <div className="chips">
        {[0, 1, 2].map((i) => {
          const d = addDays(today, -i);
          return (
            <button key={d} className={`chip${date === d ? ' on' : ''}`} onClick={() => pick(d)}>
              {i === 0 ? 'היום' : i === 1 ? 'אתמול' : 'שלשום'}
            </button>
          );
        })}
      </div>
      <div className="nutri-row">
        <Stepper value={kcal} step={50} label="קלוריות" onChange={change(setKcal)} />
        <Stepper value={protein} step={5} label="חלבון (גרם)" onChange={change(setProtein)} />
      </div>
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {(ak || ap) && (
        <p className="muted small-text">
          ממוצע ב-7 הימים האחרונים:
          {ak && ` ${ak.avg} קלוריות`}
          {ak && ap && ' ·'}
          {ap && ` ${ap.avg} גרם חלבון${lastW ? ` (${fmtNum(Math.round((ap.avg / lastW) * 10) / 10)} גרם לכל ק״ג משקל גוף)` : ''}`}
        </p>
      )}
    </div>
  );
}

// ---------- cardio ----------
function CardioCard() {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<CardioLog | undefined>();
  const list = [...data.body.cardio].reverse().slice(0, 6);
  const today = toDay();
  const week = data.body.cardio.filter((c) => c.date > addDays(today, -7));
  const weekMin = week.reduce((a, b) => a + b.minutes, 0);

  return (
    <div className="card body-card">
      <div className="card-title">🏃‍♀️ אירובי ופילאטיס</div>
      {week.length > 0 && <p className="muted small-text">השבוע: {week.length} אימונים · {weekMin} דקות</p>}
      {list.map((c) => (
        <button key={c.id} className="cardio-row" onClick={() => { setEdit(c); setOpen(true); }}>
          <span>{cardioLabel(c.type).icon} {cardioLabel(c.type).label}</span>
          <span className="muted">
            {fmtDay(c.date)} · {c.minutes} דק׳{c.kcal ? ` · ${c.kcal} קל׳` : ''}{c.km ? ` · ${fmtNum(c.km)} ק״מ` : ''}
          </span>
        </button>
      ))}
      <button className="btn" onClick={() => { setEdit(undefined); setOpen(true); }}>+ אירובי / פילאטיס</button>
      <CardioSheet open={open} edit={edit} onClose={() => setOpen(false)} />
    </div>
  );
}
