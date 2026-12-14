import { useState } from 'react';
import { useStore } from '../store';
import { Header, Stepper } from './ui';
import { LineChart } from './LineChart';
import { upsertByDate } from '../logic/body';
import { addDays, toDay } from '../logic/cycle';
import { weekStart } from '../logic/insights';
import { PROTEIN_PER_KG } from '../logic/recommend';
import { fmtNum, fmtShortDate } from '../logic/format';

const DAY = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** Weekly food diary (Sunday–Saturday): calories and protein per day, typed in from Lose It!. */
export function FoodWeek() {
  const { data, get, patch } = useStore();
  const today = toDay();
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState(thisWeek);
  const [sel, setSel] = useState(today);
  const intake = data.body.intake;
  const entry = (d: string) => intake.find((x) => x.date === d);
  const lastK = [...intake].reverse().find((x) => x.kcal != null)?.kcal;
  const lastP = [...intake].reverse().find((x) => x.protein != null)?.protein;
  const [kcal, setKcal] = useState(entry(sel)?.kcal ?? lastK ?? 1600);
  const [protein, setProtein] = useState(entry(sel)?.protein ?? lastP ?? 100);
  const [saved, setSaved] = useState(false);
  const kg = data.body.weights[data.body.weights.length - 1]?.kg;
  const target = kg ? Math.round((kg * PROTEIN_PER_KG) / 5) * 5 : null;

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const logged = days.map(entry).filter((e) => e && (e.kcal != null || e.protein != null));
  const ak = mean(logged.map((e) => e!.kcal).filter((n): n is number => n != null));
  const ap = mean(logged.map((e) => e!.protein).filter((n): n is number => n != null));
  const hitProtein = target ? logged.filter((e) => (e!.protein ?? 0) >= target).length : 0;

  const pick = (d: string) => {
    setSel(d);
    const e = get().body.intake.find((x) => x.date === d);
    if (e?.kcal != null) setKcal(e.kcal);
    if (e?.protein != null) setProtein(e.protein);
    setSaved(false);
  };
  const goWeek = (n: number) => {
    const w = addDays(week, 7 * n);
    setWeek(w);
    pick(w === thisWeek ? today : addDays(w, 6));
  };
  const save = () => {
    const body = get().body;
    patch({ body: { ...body, intake: upsertByDate(body.intake, { date: sel, kcal, protein }) } });
    setSaved(true);
  };
  const remove = () => {
    const body = get().body;
    patch({ body: { ...body, intake: body.intake.filter((x) => x.date !== sel) } });
    setSaved(false);
  };
  const change = (f: (v: number) => void) => (v: number) => {
    f(v);
    setSaved(false);
  };

  return (
    <div className="card body-card">
      <p className="muted small-text">לוחצים על יום כדי לרשום, לתקן או למחוק.</p>
      <div className="cal-head">
        <button className="icon-btn" aria-label="השבוע הקודם" onClick={() => goWeek(-1)}>›</button>
        <div className="cal-title">
          <strong>{fmtShortDate(week)} – {fmtShortDate(addDays(week, 6))}</strong>
          <span className="muted">{week === thisWeek ? 'השבוע' : `נרשמו ${logged.length} מתוך 7 ימים`}</span>
        </div>
        <button className="icon-btn" aria-label="השבוע הבא" disabled={week >= thisWeek} onClick={() => goWeek(1)}>‹</button>
      </div>
      <div className="food-week">
        <div className="food-row head">
          <span />
          <span>קלוריות</span>
          <span>חלבון</span>
        </div>
        {days.map((d, i) => {
          const e = entry(d);
          const future = d > today;
          const ok = target != null && e?.protein != null && e.protein >= target;
          return (
            <button key={d} className={`food-row${d === sel ? ' sel' : ''}${d === today ? ' today' : ''}`} disabled={future} onClick={() => pick(d)}>
              <span className="food-day">
                {DAY[i]} <span className="muted">{fmtShortDate(d)}</span>
              </span>
              <span>{e?.kcal ?? (future ? '' : '—')}</span>
              <span className={ok ? 'food-ok' : ''}>{e?.protein != null ? `${e.protein}${ok ? ' ✓' : ''}` : future ? '' : '—'}</span>
            </button>
          );
        })}
        {logged.length > 0 && (
          <div className="food-row avg">
            <span>ממוצע</span>
            <span>{ak ?? '—'}</span>
            <span>{ap ?? '—'}</span>
          </div>
        )}
      </div>
      {target != null && logged.length > 0 && (
        <p className="muted small-text">
          יעד החלבון שלך בערך {target} גרם ביום ({fmtNum(PROTEIN_PER_KG)} גרם לכל ק״ג). השבוע הגעת אליו ב-{hitProtein} מתוך {logged.length} ימים שנרשמו.
        </p>
      )}
      <div className="food-edit">
        <div className="mini-label">
          {sel === today ? 'היום' : sel === addDays(today, -1) ? 'אתמול' : `יום ${DAY[days.indexOf(sel)] ?? ''} ${fmtShortDate(sel)}`}
        </div>
        <div className="nutri-row">
          <Stepper value={kcal} step={50} label="קלוריות" onChange={change(setKcal)} />
          <Stepper value={protein} step={5} label="חלבון (גרם)" onChange={change(setProtein)} />
        </div>
        <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : entry(sel) ? 'עדכון' : 'שמירה'}</button>
        {entry(sel) && (
          <button className="btn ghost small" onClick={remove}>מחיקת הרישום של היום הזה</button>
        )}
      </div>
    </div>
  );
}

/** The diary on its own page, opened from the nutrition card. */
export function FoodHistory({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const n = data.body.intake.filter((x) => x.kcal != null || x.protein != null).length;
  return (
    <div className="page">
      <Header title="היסטוריית יומן תזונה" sub={`${n} ימים רשומים`} onBack={onBack} />
      <FoodWeek />
    </div>
  );
}

/** Average of the logged days in the 7 days ending on each logged day. */
function rolling(rows: { date: string; v: number }[]) {
  return rows.map((r) => {
    const from = addDays(r.date, -6);
    const win = rows.filter((x) => x.date >= from && x.date <= r.date);
    return { date: r.date, v: Math.round(win.reduce((a, b) => a + b.v, 0) / win.length) };
  });
}

/** Nutrition on the Body page: quick log for today/yesterday, the trend, and a link to the diary. */
export function FoodCard({ onHistory }: { onHistory: () => void }) {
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
  const kg = data.body.weights[data.body.weights.length - 1]?.kg;

  const inRange = (from: number, to: number) => intake.filter((x) => x.date > addDays(today, -from) && x.date <= addDays(today, -to));
  const avgK = (rows: typeof intake) => mean(rows.map((x) => x.kcal).filter((n): n is number => n != null));
  const avgP = (rows: typeof intake) => mean(rows.map((x) => x.protein).filter((n): n is number => n != null));
  const week = inRange(7, 0);
  const prev = inRange(14, 7);
  const k7 = avgK(week);
  const p7 = avgP(week);
  const kPrev = avgK(prev);
  const kDiff = k7 != null && kPrev != null ? k7 - kPrev : null;
  const logged = intake.filter((x) => x.kcal != null || x.protein != null).length;

  const recent = intake.filter((x) => x.date > addDays(today, -60));
  const kRows = recent.filter((x) => x.kcal != null).map((x) => ({ date: x.date, v: x.kcal! }));
  const pRows = recent.filter((x) => x.protein != null).map((x) => ({ date: x.date, v: x.protein! }));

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
  const change = (f: (v: number) => void) => (v: number) => {
    f(v);
    setSaved(false);
  };

  return (
    <div className="card body-card">
      <div className="card-title">🍽️ תזונה</div>
      <p className="muted small-text">מעתיקים לכאן כל יום את הסיכום מאפליקציית {'\u2066Lose It!\u2069'}.</p>
      <div className="chips">
        {[0, 1].map((i) => {
          const d = addDays(today, -i);
          return (
            <button key={d} className={`chip${date === d ? ' on' : ''}`} onClick={() => pick(d)}>
              {i === 0 ? 'היום' : 'אתמול'}
            </button>
          );
        })}
      </div>
      <div className="nutri-row">
        <Stepper value={kcal} step={50} label="קלוריות" onChange={change(setKcal)} />
        <Stepper value={protein} step={5} label="חלבון (גרם)" onChange={change(setProtein)} />
      </div>
      <button className="btn primary" onClick={save}>{saved ? '✓ נשמר' : existing ? 'עדכון' : 'שמירה'}</button>
      {(k7 != null || p7 != null) && (
        <div className="trend-row">
          {k7 != null && <div><span className="muted">קלוריות (7 ימים)</span><strong>{k7}</strong></div>}
          {kDiff != null && <div><span className="muted">מול שבוע קודם</span><strong>⁦{kDiff > 0 ? '+' : kDiff < 0 ? '−' : ''}{Math.abs(kDiff)}⁩</strong></div>}
          {p7 != null && <div><span className="muted">חלבון (7 ימים)</span><strong>{p7}</strong></div>}
        </div>
      )}
      {p7 != null && kg && (
        <p className="muted small-text">
          {fmtNum(Math.round((p7 / kg) * 10) / 10)} גרם חלבון לכל ק״ג משקל גוף (היעד בערך {fmtNum(PROTEIN_PER_KG)}). נרשמו {week.length} מתוך 7 הימים האחרונים.
        </p>
      )}
      {kRows.length > 1 && (
        <>
          <div className="mini-label">קלוריות ביום (חודשיים אחרונים)</div>
          <LineChart
            series={[
              { points: kRows, color: 'var(--lilac)', dots: true },
              { points: rolling(kRows), color: 'var(--lilac-deep)', line: true, width: 3 },
            ]}
          />
          {pRows.length > 1 && (
            <>
              <div className="mini-label">חלבון ביום (גרם)</div>
              <LineChart
                series={[
                  { points: pRows, color: 'var(--mint)', dots: true },
                  { points: rolling(pRows), color: 'var(--mint-deep)', line: true, width: 3 },
                ]}
              />
            </>
          )}
          <div className="legend">
            <span><i className="dot" style={{ background: 'var(--lilac)' }} /> יום</span>
            <span><i className="bar" style={{ background: 'var(--lilac-deep)' }} /> ממוצע 7 ימים</span>
          </div>
        </>
      )}
      <button className="link-row" onClick={onHistory}>
        <span>📋 היסטוריית יומן תזונה ({logged})</span>
        <span aria-hidden>‹</span>
      </button>
    </div>
  );
}
