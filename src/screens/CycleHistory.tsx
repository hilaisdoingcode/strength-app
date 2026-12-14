import { useState } from 'react';
import { useStore } from '../store';
import { Header } from '../components/ui';
import { addDays, averagePeriodLength, daysBetween, normalizePeriods, periodDays, toDay } from '../logic/cycle';
import { fmtDate } from '../logic/format';

/** Every period, newest first: dates, length, days until the next one. Add past ones, mark or fix the end, delete. */
export function CycleHistory({ onBack }: { onBack: () => void }) {
  const { data, get, patch } = useStore();
  const [adding, setAdding] = useState(false);
  const [start, setStart] = useState(toDay());
  const [end, setEnd] = useState('');
  const [editEnd, setEditEnd] = useState<string | null>(null);
  const [endDate, setEndDate] = useState('');
  const periods = normalizePeriods(data.body.periods);
  const ends = data.body.periodEnds;
  const today = toDay();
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
    <div className="page">
      <Header title="היסטוריית מחזור" sub={`${periods.length} מחזורים`} onBack={onBack} />
      {adding ? (
        <div className="card custom-form">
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
          <button className="btn ghost small" onClick={() => setAdding(false)}>ביטול</button>
        </div>
      ) : (
        <button className="btn soft" onClick={() => setAdding(true)}>+ הוספת מחזור מהעבר</button>
      )}
      {periods.length === 0 && <p className="muted center">עוד אין מחזורים רשומים.</p>}
      <div className="weigh-list">
        {[...periods].reverse().map((p) => {
          const d = periodDays(p, ends);
          const next = periods[periods.indexOf(p) + 1];
          const cycleLen = next ? daysBetween(p, next) : null;
          return (
            <div key={p} className="card period-card">
              <div className="period-row">
                <span className="pr-dates">
                  <strong>{fmtDate(p)}</strong>
                  {ends[p] ? <> ← {fmtDate(ends[p])}</> : null}
                </span>
                <button className="icon-btn" aria-label="מחיקה" onClick={() => confirm(`למחוק את המחזור שהתחיל ב-${fmtDate(p)}?`) && save(periods.filter((x) => x !== p), ends)}>✕</button>
              </div>
              <div className="muted small-text">
                {d ? `${d} ימי מחזור` : 'עוד לא סומן סיום'}
                {cycleLen ? ` · מחזור של ${cycleLen} ימים (עד הבא)` : next ? '' : ' · המחזור האחרון'}
              </div>
              {editEnd === p ? (
                <span className="pr-edit">
                  <input className="text-input" type="date" value={endDate} min={p} max={today} onChange={(e) => setEndDate(e.target.value)} />
                  <button className="mini-btn" onClick={() => setEndFor(p, endDate)}>שמירה</button>
                </span>
              ) : (
                <button
                  className="mini-btn"
                  onClick={() => {
                    setEditEnd(p);
                    setEndDate(ends[p] ?? (addDays(p, plen - 1) > today ? today : addDays(p, plen - 1)));
                  }}
                >
                  {ends[p] ? 'שינוי סיום' : 'סימון סיום'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
