import { useState } from 'react';
import { useStore } from '../store';
import { Header, Sheet, Stepper } from '../components/ui';
import { movingAverage, upsertByDate } from '../logic/body';
import { toDay } from '../logic/cycle';
import { fmtDayName, fmtNum } from '../logic/format';

/** '+0.5' / '−0.5', kept left-to-right inside Hebrew text. */
const signed = (n: number) => `⁦${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNum(Math.abs(n))}⁩`;

/** Every weigh-in, newest first, with the change from the one before and the 7-day average. Editable. */
export function WeightHistory({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const [edit, setEdit] = useState<{ date: string; kg: number; isNew: boolean } | null>(null);
  const asc = [...data.body.weights].sort((a, b) => a.date.localeCompare(b.date));
  const ma = new Map(movingAverage(asc).map((x) => [x.date, x.kg]));
  const rows = asc.map((w, i) => ({ ...w, diff: i > 0 ? Math.round((w.kg - asc[i - 1].kg) * 10) / 10 : null, avg: ma.get(w.date) })).reverse();
  const last = asc[asc.length - 1];

  return (
    <div className="page">
      <Header title="היסטוריית שקילות" sub={`${asc.length} שקילות`} onBack={onBack} />
      <button className="btn soft" onClick={() => setEdit({ date: toDay(), kg: last?.kg ?? 65, isNew: true })}>
        + הוספת שקילה (גם מתאריך קודם)
      </button>
      {rows.length === 0 && <p className="muted center">עוד אין שקילות.</p>}
      <div className="weigh-list">
        {rows.map((r) => (
          <button key={r.date} className="weigh-row" onClick={() => setEdit({ date: r.date, kg: r.kg, isNew: false })}>
            <span className="w-date">{fmtDayName(r.date)}</span>
            <span className="w-kg">{fmtNum(r.kg)}</span>
            <span className={`w-diff ${r.diff == null || r.diff === 0 ? '' : r.diff < 0 ? 'down' : 'up'}`}>{r.diff == null ? '' : signed(r.diff)}</span>
            <span className="w-avg muted">{r.avg != null ? `ממוצע ${fmtNum(r.avg)}` : ''}</span>
          </button>
        ))}
      </div>
      {edit && <WeighSheet {...edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function WeighSheet({ date: d0, kg: k0, isNew, onClose }: { date: string; kg: number; isNew: boolean; onClose: () => void }) {
  const { get, patch } = useStore();
  const [date, setDate] = useState(d0);
  const [kg, setKg] = useState(k0);
  const today = toDay();

  const save = () => {
    const body = get().body;
    const others = isNew ? body.weights : body.weights.filter((w) => w.date !== d0);
    if (isNew && body.weights.some((w) => w.date === date) && !confirm('כבר יש שקילה בתאריך הזה. להחליף אותה?')) return;
    patch({ body: { ...body, weights: upsertByDate(others, { date, kg }) } });
    onClose();
  };
  const remove = () => {
    if (!confirm('למחוק את השקילה הזו?')) return;
    const body = get().body;
    patch({ body: { ...body, weights: body.weights.filter((w) => w.date !== d0) } });
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={isNew ? 'שקילה חדשה' : 'עריכת שקילה'}>
      <label className="field">
        <span>תאריך</span>
        <input type="date" className="text-input" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </label>
      <Stepper value={kg} step={0.1} label="ק״ג" onChange={setKg} />
      <div className="btn-col">
        <button className="btn primary" onClick={save}>שמירה</button>
        {!isNew && <button className="btn ghost danger" onClick={remove}>🗑 מחיקת השקילה</button>}
      </div>
    </Sheet>
  );
}
