import { useState } from 'react';
import type { MeasureKey, Muscle } from '../types';
import { useStore } from '../store';
import { Header, Segmented } from '../components/ui';
import { BarChart, LineChart } from '../components/LineChart';
import { fullName } from '../components/VariantPicker';
import { protectedBands } from './Body';
import { chartable, describeRelation, exerciseSeries, gluteStrength, measureSeries, relate, activityWeightWeeks, describeActivityVsWeight, describeIntakeVsWeight, intakeWeightWeeks, maintenanceEstimate, weekendEffect, weeklyIntake, rhrByCycle, rhrSeries, weeklyExercise, slotSeries, weeklyVolume, weightTrendSeries, type Pt } from '../logic/insights';
import { recommendations } from '../logic/recommend';
import { toDay } from '../logic/cycle';
import { MEASURES } from '../logic/body';
import { fmtNum, fmtDate as fmtDay } from '../logic/format';

type View = 'ex' | 'volume' | 'body' | 'links';


export function Progress() {
  const [view, setView] = useState<View>('ex');
  return (
    <div className="page">
      <Header title="התקדמות" />
      <Tips />
      <Segmented<View>
        options={[
          { value: 'ex', label: 'תרגילים' },
          { value: 'volume', label: 'נפח' },
          { value: 'body', label: 'גוף' },
          { value: 'links', label: 'קשרים' },
        ]}
        value={view}
        onChange={setView}
      />
      {view === 'ex' && <ExerciseCharts />}
      {view === 'volume' && <VolumeCharts />}
      {view === 'body' && <BodyCharts />}
      {view === 'links' && <Links />}
    </div>
  );
}

function Tips() {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const tips = recommendations(data.body, data.sessions);
  if (!tips.length) return null;
  const shown = open ? tips : tips.slice(0, 1);
  return (
    <div className="card tips-card">
      <span className="card-title">💡 תובנות והמלצות</span>
      {shown.map((t) => (
        <div key={t.id} className="tip">
          <span className="tip-icon">{t.icon}</span>
          <span>{t.text}</span>
        </div>
      ))}
      {tips.length > 1 && (
        <button className="mini-btn" onClick={() => setOpen(!open)}>
          {open ? 'פחות' : `עוד ${tips.length - 1} ${tips.length - 1 === 1 ? 'תובנה' : 'תובנות'}`}
        </button>
      )}
      {open && <p className="gentle">ההמלצות כלליות ועדינות, והן לא תחליף לייעוץ של דיאטנית או רופא/ה.</p>}
    </div>
  );
}

const Empty = ({ text }: { text: string }) => <p className="muted center empty-chart">{text}</p>;

/** "+3.5 ק״ג (+5%) מאז 1.3" */
function Change({ pts, unit = 'ק״ג' }: { pts: Pt[]; unit?: string }) {
  if (pts.length < 2) return null;
  const a = pts[0].v;
  const b = pts[pts.length - 1].v;
  const d = Math.round((b - a) * 10) / 10;
  const pct = a ? Math.round(((b - a) / a) * 100) : 0;
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  return (
    <p className="change-line">
      {'⁦'}{sign}{fmtNum(Math.abs(d))}{'⁩'} {unit}
      {pct !== 0 && <> ({'⁦'}{pct > 0 ? '+' : '−'}{Math.abs(pct)}%{'⁩'})</>} מאז {fmtDay(pts[0].date)}
    </p>
  );
}

// ---------- per exercise / per slot ----------
function ExerciseCharts() {
  const { data } = useStore();
  const isChartable = (id: string) => !!data.program.exercises[id] && chartable(data.program.exercises[id]);
  // Slots with at least one weighted version (abs and pull-ups with bands have no weight to chart).
  const slots = data.program.workouts.flatMap((w) => w.slots.filter((s) => s.variants.some(isChartable)).map((s) => ({ w, s })));
  const [slotId, setSlotId] = useState(slots[0]?.s.id ?? '');
  const [variant, setVariant] = useState<string>('all');
  const entry = slots.find((x) => x.s.id === slotId) ?? slots[0];
  if (!entry) return <Empty text="עוד אין נתונים." />;
  const slot = entry.s;
  const done = slot.variants.filter((v) => isChartable(v) && exerciseSeries(data.sessions, v).e1rm.length);
  const v = variant !== 'all' && done.includes(variant) ? variant : 'all';
  const series = v === 'all' ? null : exerciseSeries(data.sessions, v);
  const slotPts = slotSeries(data.program, slot, data.sessions);
  const pts = series ? series.e1rm : slotPts;

  return (
    <div className="card chart-card">
      <select className="text-input select" value={slot.id} onChange={(e) => { setSlotId(e.target.value); setVariant('all'); }}>
        {data.program.workouts.map((w) => (
          <optgroup key={w.id} label={`אימון ${w.id} · ${w.name}`}>
            {slots.filter((x) => x.w.id === w.id).map(({ s }) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      {done.length > 1 && (
        <div className="chips">
          <button className={`chip${v === 'all' ? ' on' : ''}`} onClick={() => setVariant('all')}>כל הגרסאות</button>
          {done.map((id) => (
            <button key={id} className={`chip${v === id ? ' on' : ''}`} onClick={() => setVariant(id)}>{fullName(data.program.exercises[id])}</button>
          ))}
        </div>
      )}
      {pts.length < 2 ? (
        <Empty text="הגרף יופיע אחרי שתי פעמים לפחות בתרגיל הזה." />
      ) : (
        <>
          <Change pts={pts} />
          <LineChart
            series={
              series
                ? [
                    { points: series.e1rm, color: 'var(--pink-deep)', line: true, width: 3 },
                    { points: series.weight, color: 'var(--lilac-deep)', dots: true, hiColor: 'var(--coral)' },
                  ]
                : [{ points: slotPts, color: 'var(--pink-deep)', line: true, dots: true, width: 3, hiColor: 'var(--coral)' }]
            }
            bands={protectedBands(data.body.periods, data.body.periodEnds)}
          />
          <div className="legend">
            <span><i className="bar" style={{ background: 'var(--pink-deep)' }} /> 1RM משוער{series ? '' : ' (ביחידות של התרגיל המקורי)'}</span>
            {series && <span><i className="dot" style={{ background: 'var(--lilac-deep)' }} /> משקל עבודה</span>}
            <span><i className="dot" style={{ background: 'var(--coral)' }} /> אימון בחלון מחזור</span>
          </div>
          {!series && done.length > 1 && (
            <p className="gentle">כשעושים חלופה, הערך שלה מומר לפי היחס לתרגיל המקורי, כדי שאפשר יהיה לראות את כל ההתקדמות על קו אחד.</p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- weekly volume ----------
const MUSCLE_OPTS: { value: Muscle | 'all'; label: string }[] = [
  { value: 'glutes', label: 'ישבן' },
  { value: 'back', label: 'גב' },
  { value: 'hamstrings', label: 'ירך אחורית' },
  { value: 'quads', label: 'ירך קדמית' },
  { value: 'chest', label: 'חזה' },
  { value: 'shoulders', label: 'כתפיים' },
  { value: 'all', label: 'הכל' },
];

function VolumeCharts() {
  const { data } = useStore();
  const [m, setM] = useState<Muscle | 'all'>('glutes');
  const pts = weeklyVolume(data, m, 12);
  const any = pts.some((p) => p.v > 0);
  const thisWeek = pts[pts.length - 1].v;
  const prev = pts.slice(0, -1).filter((p) => p.v > 0);
  const avg = prev.length ? Math.round(prev.reduce((a, b) => a + b.v, 0) / prev.length) : null;
  return (
    <div className="card chart-card">
      <div className="card-title">נפח אימון שבועי (סטים × חזרות × משקל)</div>
      <div className="chips">
        {MUSCLE_OPTS.map((o) => (
          <button key={o.value} className={`chip${m === o.value ? ' on' : ''}`} onClick={() => setM(o.value)}>{o.label}</button>
        ))}
      </div>
      {!any ? (
        <Empty text="עוד אין אימונים ב-12 השבועות האחרונים." />
      ) : (
        <>
          <BarChart points={pts} color="var(--pink)" />
          <p className="muted small-text">
            השבוע עד עכשיו: {thisWeek.toLocaleString('he-IL')} ק״ג{avg != null ? ` · ממוצע שבועי קודם: ${avg.toLocaleString('he-IL')} ק״ג` : ''}
          </p>
          <p className="gentle">כל תרגיל נספר לכל קבוצות השריר שהוא עובד עליהן. תרגילים בלי משקל (גומייה, משקל גוף) לא נכנסים לחישוב.</p>
        </>
      )}
    </div>
  );
}

// ---------- body ----------
function BodyCharts() {
  const { data } = useStore();
  const w = data.body.weights;
  const ma = weightTrendSeries(data.body);
  const bands = protectedBands(data.body.periods, data.body.periodEnds);
  return (
    <>
      <div className="card chart-card">
        <div className="card-title">⚖️ משקל גוף</div>
        {w.length < 2 ? (
          <Empty text="הגרף יופיע אחרי שתי שקילות." />
        ) : (
          <>
            <Change pts={ma} />
            <LineChart
              series={[
                { points: w.map((x) => ({ date: x.date, v: x.kg })), color: 'var(--pink)', dots: true },
                { points: ma, color: 'var(--pink-deep)', line: true, width: 3 },
              ]}
              bands={bands}
            />
            <div className="legend">
              <span><i className="dot" style={{ background: 'var(--pink)' }} /> שקילה</span>
              <span><i className="bar" style={{ background: 'var(--pink-deep)' }} /> ממוצע 7 ימים</span>
            </div>
          </>
        )}
      </div>
      {MEASURES.map((m) => {
        const pts = measureSeries(data.body, m.key);
        return (
          <div key={m.key} className="card chart-card">
            <div className="card-title">📏 {m.label}</div>
            {pts.length < 2 ? (
              <Empty text="הגרף יופיע אחרי שתי מדידות." />
            ) : (
              <>
                <Change pts={pts} unit="ס״מ" />
                <LineChart series={[{ points: pts, color: 'var(--lilac-deep)', line: true, dots: true }]} />
              </>
            )}
          </div>
        );
      })}
      <HealthCharts />
    </>
  );
}

// ---------- connections ----------
interface Pair {
  title: string;
  a: { name: string; label: string; pts: Pt[]; color: string; bars?: boolean };
  bs: { key: MeasureKey; name: string; label: string; pts: Pt[] }[];
}

function Links() {
  const { data } = useStore();
  const label = (k: MeasureKey) => MEASURES.find((m) => m.key === k)!.label;
  const m = (k: MeasureKey, name: string) => ({ key: k, name, label: label(k), pts: measureSeries(data.body, k) });
  const pairs: Pair[] = [
    {
      title: 'כוח הישבן מול מדידת הישבן',
      a: { name: 'כוח הישבן', label: 'כוח ישבן (סכום 1RM משוער של תרגילי הישבן)', pts: gluteStrength(data.program, data.sessions), color: 'var(--pink-deep)' },
      bs: [m('hips', 'ישבן')],
    },
    {
      title: 'מגמת המשקל מול מותניים ובטן',
      a: { name: 'המשקל', label: 'משקל (ממוצע 7 ימים)', pts: weightTrendSeries(data.body), color: 'var(--pink-deep)' },
      bs: [m('waist', 'מותניים'), m('belly', 'בטן')],
    },
    {
      title: 'נפח אימון מול זרוע וירך',
      a: { name: 'נפח האימונים', label: 'נפח אימון שבועי', pts: weeklyVolume(data, 'all', 26).filter((p) => p.v > 0), color: 'var(--pink)', bars: true },
      bs: [m('arm', 'זרוע'), m('thigh', 'ירך')],
    },
  ];

  return (
    <>
      <p className="gentle links-intro">
        כאן רואים שני דברים על אותו ציר זמן, כדי לבדוק אם הם זזים יחד. הסיכום מופיע רק אחרי 6 נקודות לפחות, וחשוב לזכור: זו מגמה, לא הוכחה.
      </p>
      {pairs.map((p) => {
        const all = [...p.a.pts, ...p.bs.flatMap((b) => b.pts)].map((x) => x.date).sort();
        const domain: [string, string] | undefined = all.length ? [all[0], all[all.length - 1]] : undefined;
        return (
          <div key={p.title} className="card chart-card">
            <div className="card-title">🔗 {p.title}</div>
            <div className="mini-label">{p.a.label}</div>
            {p.a.pts.length ? (
              <LineChart series={[{ points: p.a.pts, color: p.a.color, line: true, dots: p.a.bars, width: 3 }]} domain={domain} />
            ) : (
              <Empty text="עוד אין נתונים." />
            )}
            {p.bs.map((b) => (
              <div key={b.key}>
                <div className="mini-label">{b.label} (ס״מ)</div>
                {b.pts.length ? (
                  <LineChart series={[{ points: b.pts, color: 'var(--lilac-deep)', line: true, dots: true }]} domain={domain} />
                ) : (
                  <Empty text="עוד אין מדידות." />
                )}
                <p className="relation">{describeRelation(p.a.name, b.name, relate(p.a.pts, b.pts))}</p>
              </div>
            ))}
          </div>
        );
      })}
      <FoodLinks />
      <HealthLinks />
    </>
  );
}

function HealthCharts() {
  const { data } = useStore();
  const rhr = rhrSeries(data.body);
  const ex = weeklyExercise(data.body, 12);
  const hasEx = (data.body.health.ex ?? []).length > 0;
  const bands = protectedBands(data.body.periods, data.body.periodEnds);
  return (
    <>
    {hasEx && (
      <div className="card chart-card">
        <div className="card-title">⌚ דקות פעילות בשבוע</div>
        <p className="muted small-text">השבוע עד עכשיו: {ex[ex.length - 1].v} דקות. ההמלצה הכללית היא 150 דקות בשבוע של פעילות במאמץ בינוני.</p>
        <BarChart points={ex} color="var(--mint-deep)" />
      </div>
    )}
    {rhr.length > 0 && (
    <div className="card chart-card">
      <div className="card-title">❤️ דופק במנוחה</div>
      {rhr.length < 2 ? (
        <Empty text="הגרף יופיע אחרי שני ימים." />
      ) : (
        <LineChart series={[{ points: rhr, color: 'var(--pink-deep)', dots: true, line: true }]} bands={bands} />
      )}
    </div>
    )}
    </>
  );
}

function HealthLinks() {
  const { data } = useStore();
  const rhr = rhrSeries(data.body);
  const hasEx = (data.body.health.ex ?? []).length > 0;
  if (!rhr.length && !hasEx) return null;
  const bands = protectedBands(data.body.periods, data.body.periodEnds);
  const cyc = rhrByCycle(rhr, bands);
  const ex = weeklyExercise(data.body, 12);
  const ma = weightTrendSeries(data.body).filter((p) => p.date >= ex[0].date);
  const domain: [string, string] = [ex[0].date, toDay()];
  return (
    <>
    {hasEx && (
      <div className="card chart-card">
        <div className="card-title">🔗 דקות פעילות מול מגמת המשקל</div>
        <div className="mini-label">דקות פעילות בשבוע (מהשעון)</div>
        <BarChart points={ex} color="var(--mint-deep)" />
        <div className="mini-label">משקל (ממוצע 7 ימים)</div>
        {ma.length ? (
          <LineChart series={[{ points: ma, color: 'var(--pink-deep)', line: true, width: 3 }]} domain={domain} />
        ) : (
          <Empty text="עוד אין שקילות בתקופה הזו." />
        )}
        {describeActivityVsWeight(activityWeightWeeks(data.body)).map((t) => (
          <p key={t} className="relation">{t}</p>
        ))}
      </div>
    )}
    {rhr.length > 0 && (
    <div className="card chart-card">
      <div className="card-title">🔗 דופק במנוחה והמחזור</div>
      <LineChart series={[{ points: rhr, color: 'var(--pink-deep)', line: true, dots: true }]} bands={bands} />
      <p className="relation">
        {cyc == null
          ? 'צריך לפחות 3 ימים בתוך תקופת המחזור (השבוע שלפני והמחזור עצמו, הרקע הצבוע) ו-3 ימים מחוצה לה כדי להשוות.'
          : Math.abs(cyc.inside - cyc.outside) < 1.5
            ? `הדופק במנוחה דומה בשתי התקופות (${fmtNum(cyc.inside)} לעומת ${fmtNum(cyc.outside)}).`
            : cyc.inside > cyc.outside
              ? `בשבוע שלפני המחזור ובזמנו הדופק במנוחה גבוה בממוצע ב-${fmtNum(Math.round((cyc.inside - cyc.outside) * 10) / 10)} פעימות. זה נפוץ ותקין, וזו עוד סיבה להקל על עצמך בימים האלה.`
              : `בשבוע שלפני המחזור ובזמנו הדופק במנוחה דווקא נמוך יותר בממוצע (${fmtNum(cyc.inside)} לעומת ${fmtNum(cyc.outside)}).`}
      </p>
    </div>
    )}
    </>
  );
}

function FoodLinks() {
  const { data } = useStore();
  if (!data.body.intake.some((x) => x.kcal != null)) return null;
  const weeks = weeklyIntake(data.body, 12);
  const ma = weightTrendSeries(data.body).filter((p) => p.date >= weeks[0].date);
  const domain: [string, string] = [weeks[0].date, toDay()];
  const m = maintenanceEstimate(data.body);
  const we = weekendEffect(data.body);
  return (
    <div className="card chart-card">
      <div className="card-title">🔗 קלוריות מול מגמת המשקל</div>
      <div className="mini-label">ממוצע קלוריות ביום, לפי שבוע</div>
      <BarChart points={weeks} color="var(--lilac-deep)" />
      <div className="mini-label">משקל (ממוצע 7 ימים)</div>
      {ma.length ? (
        <LineChart series={[{ points: ma, color: 'var(--pink-deep)', line: true, width: 3 }]} domain={domain} />
      ) : (
        <Empty text="עוד אין שקילות בתקופה הזו." />
      )}
      <p className="relation">{describeIntakeVsWeight(intakeWeightWeeks(data.body))}</p>
      <p className="relation">
        {m
          ? `הערכה גסה של כמות האיזון שלך: בערך ${m.kcal} קלוריות ביום. החישוב לוקח את הממוצע שרשמת ב-28 הימים האחרונים (${m.days} ימים) ומתקן לפי שינוי של ${m.change > 0 ? '+' : m.change < 0 ? '−' : ''}${fmtNum(Math.abs(m.change))} ק״ג במגמת המשקל. זו הערכה, לא יעד: רישום חלקי, מים ומחזור משפיעים עליה.`
          : 'הערכת כמות האיזון (כמה קלוריות שומרות על משקל יציב) תופיע אחרי 14 ימי רישום לפחות בחודש האחרון, עם שקילות בתחילתו ובסופו.'}
      </p>
      {we && Math.abs(we.weekend - we.weekday) >= 200 && (
        <p className="relation">
          {we.weekend > we.weekday
            ? `בסופי שבוע (שישי–שבת) את אוכלת בממוצע ${we.weekend - we.weekday} קלוריות יותר מבאמצע השבוע (${we.weekend} לעומת ${we.weekday}).`
            : `באמצע השבוע את אוכלת בממוצע ${we.weekday - we.weekend} קלוריות יותר מבסופי שבוע (${we.weekday} לעומת ${we.weekend}).`}
        </p>
      )}
    </div>
  );
}
