import { useState } from 'react';
import type { Goals, MeasureKey } from '../types';
import { useStore } from '../store';
import { Sheet, Stepper } from './ui';
import { Glitter } from './Glitter';
import { MEASURES } from '../logic/body';
import { currentMeasure, currentWeight, goalRows, goalToCelebrate, liftBest, liftOptions, nextGoal } from '../logic/goals';
import { fmtNum } from '../logic/format';

/** Settings → goals: weight, strength workouts per week, measurements, a working weight in an exercise. */
export function GoalsEditor() {
  const { data, get, patch } = useStore();
  const g: Goals = data.meta.goals ?? {};
  const set = (next: Goals) => patch({ meta: { ...get().meta, goals: next } });
  const options = liftOptions(data.program);
  const used = new Set((g.lifts ?? []).map((l) => l.exerciseId));
  const free = options.filter((d) => !used.has(d.id));
  const [pick, setPick] = useState(free[0]?.id ?? '');
  const cw = currentWeight(data.body);

  return (
    <div className="goals-editor">
      <div className="goal-block">
        <div className="mini-label">⚖️ משקל יעד</div>
        {g.weight ? (
          <>
            <Stepper value={g.weight.target} step={0.5} label="ק״ג" onChange={(v) => set({ ...g, weight: { ...g.weight!, target: v } })} />
            <p className="muted small-text">נקודת ההתחלה: {fmtNum(g.weight.start)} ק״ג (הממוצע כשנקבע היעד).</p>
            <button className="btn ghost small" onClick={() => set({ ...g, weight: undefined })}>הסרת היעד</button>
          </>
        ) : (
          <button className="btn soft small" disabled={cw == null} onClick={() => set({ ...g, weight: { target: Math.round((cw! - 2) * 2) / 2, start: cw! } })}>
            {cw == null ? 'צריך קודם שקילה אחת' : '+ קביעת משקל יעד'}
          </button>
        )}
      </div>

      <div className="goal-block">
        <div className="mini-label">🏋️‍♀️ אימוני כוח בשבוע</div>
        <div className="chips">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={`chip${(g.perWeek ?? 0) === n ? ' on' : ''}`} onClick={() => set({ ...g, perWeek: n || undefined })}>
              {n === 0 ? 'בלי יעד' : n}
            </button>
          ))}
        </div>
      </div>

      <div className="goal-block">
        <div className="mini-label">📏 מדידות יעד (ס״מ)</div>
        {MEASURES.map((m) => {
          const goal = (g.measures ?? []).find((x) => x.key === m.key);
          const cur = currentMeasure(data.body, m.key);
          const update = (list: NonNullable<Goals['measures']>) => set({ ...g, measures: list.length ? list : undefined });
          return goal ? (
            <div key={m.key} className="measure-row">
              <Stepper value={goal.target} step={0.5} label={m.label} onChange={(v) => update((g.measures ?? []).map((x) => (x.key === m.key ? { ...x, target: v } : x)))} />
              <button className="icon-btn" aria-label="הסרת היעד" onClick={() => update((g.measures ?? []).filter((x) => x.key !== m.key))}>✕</button>
            </div>
          ) : (
            <button
              key={m.key}
              className="btn ghost small"
              disabled={cur == null}
              onClick={() => update([...(g.measures ?? []), { key: m.key as MeasureKey, target: Math.round((cur! - 2) * 2) / 2, start: cur! }])}
            >
              + {m.label}{cur == null ? ' (אחרי מדידה ראשונה)' : ''}
            </button>
          );
        })}
      </div>

      <div className="goal-block">
        <div className="mini-label">🏆 יעד כוח בתרגיל (משקל עבודה, ק״ג)</div>
        {(g.lifts ?? []).map((l) => (
          <div key={l.exerciseId} className="measure-row">
            <Stepper
              value={l.target}
              step={2.5}
              label={data.program.exercises[l.exerciseId]?.name ?? 'תרגיל'}
              onChange={(v) => set({ ...g, lifts: (g.lifts ?? []).map((x) => (x.exerciseId === l.exerciseId ? { ...x, target: v } : x)) })}
            />
            <button className="icon-btn" aria-label="הסרת היעד" onClick={() => set({ ...g, lifts: (g.lifts ?? []).filter((x) => x.exerciseId !== l.exerciseId) })}>✕</button>
          </div>
        ))}
        {free.length > 0 && (
          <div className="goal-add">
            <select className="text-input" value={free.some((d) => d.id === pick) ? pick : free[0].id} onChange={(e) => setPick(e.target.value)}>
              {free.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <button
              className="btn soft small"
              onClick={() => {
                const id = free.some((d) => d.id === pick) ? pick : free[0].id;
                const best = liftBest(data.sessions, id);
                set({ ...g, lifts: [...(g.lifts ?? []), { exerciseId: id, start: best, target: Math.round((best + 5) / 2.5) * 2.5 || 20 }] });
              }}
            >
              + הוספה
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Progress toward each goal (Home). */
export function GoalsCard({ onSetup }: { onSetup: () => void }) {
  const { data } = useStore();
  const rows = goalRows(data);
  if (!rows.length) {
    return (
      <button className="btn ghost" onClick={onSetup}>🎯 הגדרת יעדים</button>
    );
  }
  return (
    <div className="card goals-card">
      <div className="card-title">🎯 היעדים שלי</div>
      {rows.map((r) => (
        <div key={r.id} className={`goal-row${r.reached ? ' reached' : ''}`}>
          <div className="goal-top">
            <span>{r.icon} {r.title}</span>
            <span className="goal-status">{r.status}</span>
          </div>
          <div className="goal-bar"><i style={{ width: `${Math.round(r.pct * 100)}%` }} /></div>
          <div className="muted small-text">{r.detail}</div>
        </div>
      ))}
      <button className="mini-btn" onClick={onSetup}>עריכת היעדים</button>
    </div>
  );
}

/** A small party when a goal is reached, once per goal, with the offer to set the next one. */
export function GoalCelebration({ onNewGoal }: { onNewGoal: () => void }) {
  const { data, get, patch } = useStore();
  const row = goalToCelebrate(data);
  if (!row) return null;
  const weekly = row.id === 'perWeek';
  const mark = (goals?: Goals) => {
    const meta = get().meta;
    patch({ meta: { ...meta, goals: goals ?? meta.goals, celebrated: [...(meta.celebrated ?? []), row.key].slice(-50) } });
  };
  return (
    <>
      <Glitter />
      <Sheet open onClose={() => mark()} title="🎉 הגעת ליעד!">
        <div className="custom-form celebrate">
          <div className="celebrate-icon">{row.icon}</div>
          <p className="celebrate-title">{weekly ? 'עמדת ביעד האימונים של השבוע!' : `${row.title}: עמדת ביעד!`}</p>
          <p className="muted center">{row.detail}</p>
          <p className="center">{weekly ? 'כל הכבוד על ההתמדה 💪 רוצה להעלות את היעד השבועי?' : 'איזה כיף, כל הכבוד! 💜 רוצה לקבוע יעד חדש?'}</p>
          <button
            className="btn primary"
            onClick={() => {
              mark(nextGoal(get(), row.id));
              onNewGoal();
            }}
          >
            {weekly ? 'כן, להעלות את היעד' : 'כן, יעד חדש'}
          </button>
          <button className="btn ghost" onClick={() => mark()}>
            {weekly ? 'לא, להשאיר ככה' : 'לא עכשיו'}
          </button>
          {!weekly && <p className="muted small-text center">ב"כן" נפתח מסך היעדים עם הצעה ליעד הבא, ואפשר לשנות אותה.</p>}
        </div>
      </Sheet>
    </>
  );
}
