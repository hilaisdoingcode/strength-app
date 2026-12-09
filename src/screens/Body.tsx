import { useState } from 'react';
import type { CardioLog, MeasureKey, Measurement } from '../types';
import { useStore } from '../store';
import { Header, Sheet, Stepper } from '../components/ui';
import { LineChart } from '../components/LineChart';
import { CardioSheet } from '../components/CardioSheet';
import { cardioLabel, daysSinceMeasure, MEASURES, measureChanges, movingAverage, trendOver, upsertByDate } from '../logic/body';
import { addDays, averageCycleLength, cycleOn, normalizePeriods, phaseNote, toDay } from '../logic/cycle';
import { fmtNum } from '../logic/format';

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
/** '+0.5' / '−0.5', kept left-to-right inside Hebrew text. */
const signed = (n: number) => `⁦${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNum(Math.abs(n))}⁩`;

export function Body() {
  return (
    <div className="page">
      <Header title="גוף" />
      <WeightCard />
      <MeasureCard />
      <CycleCard />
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
  const cyc = cycleOn(data.body.periods, today);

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
            bands={protectedBands(data.body.periods)}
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
export function protectedBands(periods: string[]) {
  const p = normalizePeriods(periods);
  const bands = p.map((d) => ({ from: addDays(d, -7), to: addDays(d, 4) }));
  if (p.length) {
    const next = addDays(p[p.length - 1], averageCycleLength(p));
    bands.push({ from: addDays(next, -7), to: addDays(next, 4) });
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
  const [date, setDate] = useState(toDay());
  const periods = normalizePeriods(data.body.periods);
  const today = toDay();
  const cyc = cycleOn(periods, today);
  const len = averageCycleLength(periods);

  const setPeriods = (p: string[]) => patch({ body: { ...get().body, periods: normalizePeriods(p) } });

  return (
    <div className="card body-card">
      <div className="card-title">🌸 מחזור</div>
      {cyc ? (
        <p className="phase-line">{phaseNote(cyc)}</p>
      ) : (
        <p className="muted">עוד אין תאריכים. הוסיפי את תאריך ההתחלה של המחזור האחרון (ואם את זוכרת, גם של הקודמים).</p>
      )}
      {periods.length > 0 && (
        <p className="muted small-text">
          אורך מחזור ממוצע: {len} ימים{periods.length < 2 ? ' (ברירת מחדל עד שיהיו עוד נתונים)' : ''}
          {cyc && ` · המחזור הבא צפוי בערך ב-${fmtDay(cyc.nextDate)}`}
        </p>
      )}
      <div className="period-list">
        {[...periods].reverse().slice(0, 8).map((p) => (
          <span key={p} className="period-chip">
            {fmtDay(p)}
            <button aria-label="מחיקה" onClick={() => confirm(`למחוק את ${fmtDay(p)}?`) && setPeriods(periods.filter((x) => x !== p))}>✕</button>
          </span>
        ))}
      </div>
      {adding ? (
        <div className="inline-entry">
          <input className="text-input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <button className="btn primary" onClick={() => { if (date) setPeriods([...periods, date]); setAdding(false); }}>הוספה</button>
        </div>
      ) : (
        <button className="btn ghost small" onClick={() => setAdding(true)}>+ הוספת תאריך מהעבר</button>
      )}
      <p className="gentle">
        🌷 בשבוע שלפני המחזור ובחמשת הימים הראשונים שלו, אימון חלש לא יוביל להורדת משקל. האפליקציה פשוט תחזור על אותו יעד.
      </p>
    </div>
  );
}

// ---------- calories eaten ----------
function CaloriesCard() {
  const { data, get, patch } = useStore();
  const today = toDay();
  const [date, setDate] = useState(today);
  const intake = data.body.intake;
  const existing = intake.find((x) => x.date === date);
  const last = intake[intake.length - 1];
  const [kcal, setKcal] = useState(existing?.kcal ?? last?.kcal ?? 1600);
  const [saved, setSaved] = useState(false);
  const week = intake.filter((x) => x.date > addDays(today, -7));
  const avg = week.length ? Math.round(week.reduce((a, b) => a + b.kcal, 0) / week.length) : null;

  const pick = (d: string) => {
    setDate(d);
    const e = get().body.intake.find((x) => x.date === d);
    if (e) setKcal(e.kcal);
    setSaved(false);
  };
  const save = () => {
    const body = get().body;
    patch({ body: { ...body, intake: upsertByDate(body.intake, { date, kcal }) } });
    setSaved(true);
  };

  return (
    <div className="card body-card">
      <div className="card-title">🍽️ קלוריות שאכלתי</div>
      <p className="muted small-text">מעתיקים לכאן את הסיכום היומי מאפליקציית {'⁦Lose It!⁩'}, וזה ישמש בהמשך להמלצות.</p>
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
      <div className="inline-entry">
        <Stepper value={kcal} step={50} label="קלוריות" onChange={(v) => { setKcal(v); setSaved(false); }} />
        <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      </div>
      {avg != null && <p className="muted small-text">ממוצע ב-7 הימים האחרונים: {avg} קלוריות ({week.length} ימים רשומים)</p>}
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
      <div className="card-title">🏃‍♀️ אירובי</div>
      {week.length > 0 && <p className="muted small-text">השבוע: {week.length} אימונים · {weekMin} דקות</p>}
      {list.map((c) => (
        <button key={c.id} className="cardio-row" onClick={() => { setEdit(c); setOpen(true); }}>
          <span>{cardioLabel(c.type).icon} {cardioLabel(c.type).label}</span>
          <span className="muted">
            {fmtDay(c.date)} · {c.minutes} דק׳{c.kcal ? ` · ${c.kcal} קל׳` : ''}{c.km ? ` · ${fmtNum(c.km)} ק״מ` : ''}
          </span>
        </button>
      ))}
      <button className="btn" onClick={() => { setEdit(undefined); setOpen(true); }}>+ אימון אירובי</button>
      <CardioSheet open={open} edit={edit} onClose={() => setOpen(false)} />
    </div>
  );
}
