import { useState } from 'react';
import { useStore } from '../store';
import { Stepper } from './ui';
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
      <div className="card-title">🍽️ יומן תזונה</div>
      <p className="muted small-text">מעתיקים לכאן כל יום את הסיכום מאפליקציית {'\u2066Lose It!\u2069'}. לוחצים על יום כדי לרשום או לתקן.</p>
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
