import { useRef, useState } from 'react';
import type { Difficulty, ExerciseDef, ExerciseLog, FreeItem, Session, SetLog } from '../types';
import { useStore } from '../store';
import { blockLabel, DIFFICULTY_LABELS, dropWeight, fmtDate, fmtW, noWeight, repsUnit, targetText, uid } from '../logic/format';
import { describeSets, lastLogFor } from '../logic/records';
import { hasProgress, lastFreeSets, makeLog, resolveGraduation, type GraduationChoice } from '../logic/session';
import { Header, Stepper } from '../components/ui';
import { VariantPicker, fullName } from '../components/VariantPicker';
import { estimateState, needsEstimate } from '../logic/calibration';
import { PlatesLine } from '../components/ExerciseEditor';

const CABLE_ABS = 'כפיפות בטן בפולי';
const ABS_SUGGESTIONS = [CABLE_ABS, 'כפיפות בטן', 'פלאנק (שניות)', 'הרמות רגליים', 'בטן אופניים', 'דד באג', 'רוסיאן טוויסט', 'מספריים'];

export function ExerciseScreen() {
  const { data, patch, get } = useStore();
  const s = data.active!;
  const idx = s.exercises.findIndex((e) => e.slotId === s.openSlot);
  const log = s.exercises[idx];
  const wo = data.program.workouts.find((w) => w.id === s.workoutId)!;
  const slot = wo.slots.find((x) => x.id === log.slotId)!;
  const def = data.program.exercises[log.exerciseId];
  const state = def.kind !== 'free' && needsEstimate(data.states[log.exerciseId])
    ? estimateState(slot, def, data)
    : data.states[log.exerciseId];
  const [picker, setPicker] = useState(false);
  const last = lastLogFor(data.sessions, def.id);
  const [needDiff, setNeedDiff] = useState(false);
  const [showNote, setShowNote] = useState(!!log.note);
  const diffRef = useRef<HTMLDivElement>(null);

  const updateLog = (fn: (l: ExerciseLog) => ExerciseLog) => {
    const cur = get().active!;
    patch({ active: { ...cur, exercises: cur.exercises.map((e) => (e.slotId === log.slotId ? fn(e) : e)) } });
  };

  const setSet = (id: string, p: Partial<SetLog>) =>
    updateLog((l) => {
      const target = l.sets.find((x) => x.id === id)!;
      const i = l.sets.indexOf(target);
      return {
        ...l,
        sets: l.sets.map((x, j) => {
          if (x.id === id) return { ...x, ...p };
          // A weight change carries forward to the later, not-yet-done sets of the same group.
          if (p.weight != null && j > i && !x.done && x.kind === target.kind && x.blockId === target.blockId) {
            return { ...x, weight: p.weight };
          }
          return x;
        }),
      };
    });

  const go = (slotId: string | null) => {
    const cur = get().active!;
    patch({ active: { ...cur, openSlot: slotId } });
    window.scrollTo(0, 0);
  };

  const nextPending = () => {
    const order = get().active!.exercises;
    const i = order.findIndex((e) => e.slotId === log.slotId);
    return [...order.slice(i + 1), ...order.slice(0, i)].find((e) => e.status === 'pending')?.slotId ?? null;
  };

  const finish = () => {
    if (def.kind !== 'free' && !log.difficulty) {
      setNeedDiff(true);
      diffRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    updateLog((l) => ({ ...l, status: 'done' }));
    go(nextPending());
  };

  const skip = () => {
    updateLog((l) => ({ ...l, status: 'skipped' }));
    go(nextPending());
  };

  const changeVariant = (exId: string) => {
    if (exId === log.exerciseId) return;
    if (hasProgress(log) && !confirm('מה שכבר נרשם בתרגיל הזה יימחק. להחליף גרסה?')) return;
    const d = get();
    const nd = d.program.exercises[exId];
    const st = nd.kind !== 'free' && needsEstimate(d.states[exId]) ? estimateState(slot, nd, d) : d.states[exId];
    updateLog(() => makeLog(slot, nd, st, d.sessions));
    setPicker(false);
    setShowNote(false);
    window.scrollTo(0, 0);
  };

  const resolve = (c: GraduationChoice) => {
    const d = get();
    const st = resolveGraduation(d.states[def.id], c);
    patch({ states: { ...d.states, [def.id]: st } });
    if (!hasProgress(log)) updateLog((l) => ({ ...makeLog(slot, def, st), status: l.status }));
  };

  const workSets = log.sets.filter((x) => x.kind === 'work');
  const doneCount = log.sets.filter((x) => x.done).length;

  return (
    <div className={`page with-bottom-bar w-${s.workoutId}`}>
      <Header title={slot.name} sub={`תרגיל ${idx + 1} מתוך ${s.exercises.length}`} onBack={() => go(null)} />

      {def.kind !== 'free' && (
        <button className="variant-btn" onClick={() => setPicker(true)}>
          <span className="vb-name">
            {fullName(def)}
            {slot.variants[0] !== def.id && <span className="badge">חלופה</span>}
          </span>
          <span className="vb-action">🔄 החלפה</span>
        </button>
      )}
      <VariantPicker open={picker} onClose={() => setPicker(false)} slotId={slot.id} workoutId={s.workoutId} current={def.id} onPick={changeVariant} />

      {state?.pending && def.kind === 'pullup' && (
        <div className="card choice pop">
          <h3>🎉 הגיע הזמן לעבור לבלי גומייה</h3>
          <p>הסטים עם הגומייה הדקה הגיעו לטווח העליון. מה עושים איתם מעכשיו?</p>
          <button className="btn primary" onClick={() => resolve('convert')}>להפוך אותם לסטים בלי גומייה</button>
          <button className="btn" onClick={() => resolve('drop')}>לוותר עליהם ולהישאר רק עם הסטים בלי גומייה</button>
          <button className="btn ghost" onClick={() => resolve('stay')}>להישאר עוד קצת עם הגומייה הדקה</button>
        </div>
      )}

      {def.kind !== 'free' && (
        <div className="duo">
          <div className="card target">
            <div className="card-title">היעד להיום</div>
            {log.targets.map((b) => (
              <div key={b.id} className="target-line">
                {def.kind !== 'pullup' && blockLabel(b) && <span className="tl-label">{blockLabel(b)}</span>}
                <span className="tl-main">{targetText(def, b)}</span>
              </div>
            ))}
            {def.complex && log.targets[0] && (
              <div className="target-line small">
                ירידה ל-{fmtW(dropWeight(log.targets[0].weight, def.complex.dropRatio, def.increment))}
              </div>
            )}
            {state?.reasons?.length > 0 && <div className="why">💡 {state.reasons.join(' ')}</div>}
          </div>
          <div className="card last">
            <div className="card-title">בפעם הקודמת{last ? ` · ${fmtDate(last.session.startedAt)}` : ''}</div>
            {last ? (
              <>
                {describeSets(def, last.log).map((l, i) => (
                  <div key={i} className="last-line">{l}</div>
                ))}
                {last.log.difficulty && (
                  <span className={`diff-chip d${last.log.difficulty}`}>
                    קושי {last.log.difficulty} · {DIFFICULTY_LABELS[last.log.difficulty]}
                  </span>
                )}
                {last.log.note && <div className="note-line">📝 {last.log.note}</div>}
              </>
            ) : (
              <div className="muted">עוד אין רישום קודם באפליקציה</div>
            )}
          </div>
        </div>
      )}

      {def.note && <p className="ex-note">{def.note}</p>}

      {def.kind === 'free' ? (
        <FreeAbs log={log} updateLog={updateLog} history={data.sessions} />
      ) : (
        <div className="sets">
          {log.sets.map((set) => (
            <SetRow
              key={set.id}
              def={def}
              set={set}
              label={setLabel(def, log, set, workSets)}
              onChange={(p) => setSet(set.id, p)}
            />
          ))}
        </div>
      )}

      {def.kind !== 'free' && (
        <div ref={diffRef} className={`card diff${needDiff && !log.difficulty ? ' attention' : ''}`}>
          <div className="card-title">כמה קשה היה התרגיל?</div>
          <div className="diff-row">
            {([1, 2, 3, 4, 5] as Difficulty[]).map((d) => (
              <button
                key={d}
                className={`diff-btn d${d}${log.difficulty === d ? ' on' : ''}`}
                onClick={() => updateLog((l) => ({ ...l, difficulty: d }))}
              >
                <span className="diff-num">{d}</span>
                <span className="diff-label">{DIFFICULTY_LABELS[d]}</span>
              </button>
            ))}
          </div>
          {needDiff && !log.difficulty && <div className="warn">צריך לבחור דירוג קושי לפני הסיום</div>}
        </div>
      )}

      {showNote ? (
        <textarea
          className="note-input"
          placeholder="הערה לתרגיל (לא חובה)"
          value={log.note ?? ''}
          onChange={(e) => updateLog((l) => ({ ...l, note: e.target.value }))}
        />
      ) : (
        <button className="btn ghost small" onClick={() => setShowNote(true)}>📝 הוספת הערה</button>
      )}

      <div className="bottom-bar">
        <button className="btn secondary" onClick={skip}>דילוג</button>
        <button className="btn primary grow" onClick={finish} disabled={doneCount === 0 && def.kind !== 'free'}>
          סיום תרגיל
        </button>
      </div>
    </div>
  );
}

export function setLabel(def: ExerciseDef, log: ExerciseLog, set: SetLog, work: SetLog[]): string {
  if (set.kind === 'warmup') return 'חימום';
  if (set.kind === 'finisher') return def.finisher?.label ?? 'פינישר';
  const word = def.kind === 'complex' || def.kind === 'giant' ? 'סבב' : 'סט';
  const n = work.indexOf(set) + 1;
  if (log.targets.length > 1) {
    const b = log.targets.find((t) => t.id === set.blockId);
    const inBlock = work.filter((x) => x.blockId === set.blockId).indexOf(set) + 1;
    return `${b ? blockLabel(b) : ''} · ${word} ${inBlock}`;
  }
  return `${word} ${n}`;
}

function CheckBtn({ done, onClick }: { done: boolean; onClick: () => void }) {
  return (
    <button className={`check${done ? ' on' : ''}`} onClick={onClick} aria-label={done ? 'ביטול סימון' : 'בוצע'}>
      ✓
    </button>
  );
}

export function SetRow({ def, set, label, onChange }: { def: ExerciseDef; set: SetLog; label: string; onChange: (p: Partial<SetLog>) => void }) {
  const toggle = () => onChange({ done: !set.done });
  const repsLabel = `חזרות${repsUnit(def)}`;
  const weightLabel = def.equipment === 'assisted' ? 'סיוע (ק״ג)' : def.perHand ? 'ק״ג לכל יד' : 'ק״ג';
  const isBandPullup = (def.kind === 'pullup' && def.equipment !== 'assisted') || noWeight(def);

  if (set.kind === 'finisher') {
    return (
      <div className={`set-row${set.done ? ' done' : ''}`}>
        <div className="set-label">{label}</div>
        <div className="set-main">
          <Stepper value={set.reps} step={1} min={0} label="חזרות" onChange={(v) => onChange({ reps: v })} />
          <CheckBtn done={set.done} onClick={toggle} />
        </div>
      </div>
    );
  }

  if (def.kind === 'giant' && set.kind === 'work') {
    return (
      <div className={`set-row${set.done ? ' done' : ''}`}>
        <div className="set-label">{label}</div>
        <div className="set-main">
          <Stepper value={set.weight} step={def.increment} label={weightLabel} onChange={(v) => onChange({ weight: v })} />
          <CheckBtn done={set.done} onClick={toggle} />
        </div>
        <div className="set-main two">
          <Stepper small value={set.reps} step={1} label={def.giant!.partA} onChange={(v) => onChange({ reps: v })} />
          <Stepper small value={set.reps2 ?? set.reps} step={1} label={def.giant!.partB} onChange={(v) => onChange({ reps2: v })} />
        </div>
        <div className="steps">
          <button className={`chip${set.checks?.[0] ? ' on' : ''}`} onClick={() => onChange({ checks: [!set.checks?.[0]] })}>
            {set.checks?.[0] ? '✓ ' : ''}{def.giant!.fixed}
          </button>
        </div>
        {def.barWeight != null && <PlatesLine total={set.weight} bar={def.barWeight} />}
      </div>
    );
  }

  return (
    <div className={`set-row${set.done ? ' done' : ''}${set.kind === 'warmup' ? ' warmup' : ''}`}>
      <div className="set-label">{label}</div>
      <div className="set-main">
        {!isBandPullup && (
          <Stepper value={set.weight} step={def.increment} label={weightLabel} onChange={(v) => onChange({ weight: v })} />
        )}
        <Stepper value={set.reps} step={1} label={repsLabel} onChange={(v) => onChange({ reps: v })} />
        <CheckBtn done={set.done} onClick={toggle} />
      </div>
      {def.complex && set.kind === 'work' && (
        <div className="steps">
          <span className="steps-title">ירידה ל-{fmtW(dropWeight(set.weight, def.complex.dropRatio, def.increment))}:</span>
          {def.complex.steps.map((st, i) => (
            <button
              key={i}
              className={`chip${set.checks?.[i] ? ' on' : ''}`}
              onClick={() => onChange({ checks: (set.checks ?? def.complex!.steps.map(() => false)).map((c, j) => (j === i ? !c : c)) })}
            >
              {set.checks?.[i] ? '✓ ' : ''}{st}
            </button>
          ))}
        </div>
      )}
      {def.barWeight != null && <PlatesLine total={set.weight} bar={def.barWeight} />}
    </div>
  );
}

export function FreeAbs({
  log,
  updateLog,
  history,
}: {
  log: ExerciseLog;
  updateLog: (fn: (l: ExerciseLog) => ExerciseLog) => void;
  history: Session[];
}) {
  const items = log.free ?? [];
  const used = new Set<string>();
  for (const s of history) for (const e of s.exercises) for (const f of e.free ?? []) if (f.name) used.add(f.name);
  const suggestions = [...used, ...ABS_SUGGESTIONS.filter((x) => !used.has(x))];

  const setItems = (fn: (items: FreeItem[]) => FreeItem[]) => updateLog((l) => ({ ...l, free: fn(l.free ?? []) }));
  const setItem = (id: string, fn: (it: FreeItem) => FreeItem) => setItems((xs) => xs.map((x) => (x.id === id ? fn(x) : x)));
  const setSet = (itemId: string, setId: string, p: Partial<SetLog>) =>
    setItem(itemId, (x) => {
      const i = x.sets.findIndex((y) => y.id === setId);
      return {
        ...x,
        sets: x.sets.map((y, j) => {
          if (y.id === setId) return { ...y, ...p };
          // A weight change carries forward to the later, not-yet-done sets.
          if (p.weight != null && j > i && !y.done) return { ...y, weight: p.weight };
          return y;
        }),
      };
    });
  const newSet = (weight: number, reps: number): SetLog => ({ id: uid(), kind: 'work', weight, reps, done: false });

  // Quick-add: the cable crunch is always offered (optional), plus recently used abs exercises.
  const present = new Set(items.map((x) => x.name.trim()));
  const recent: string[] = [];
  for (let i = history.length - 1; i >= 0 && recent.length < 4; i--) {
    for (const e of history[i].exercises) for (const f of e.free ?? []) {
      const n = f.name.trim();
      if (n && !recent.includes(n) && f.sets.some((s) => s.done)) recent.push(n);
    }
  }
  const quick = [CABLE_ABS, ...recent.filter((n) => n !== CABLE_ABS)].filter((n) => !present.has(n)).slice(0, 4);
  const addNamed = (name: string) => {
    const prev = lastFreeSets(name, history);
    const weight = name === CABLE_ABS ? 50 : 0;
    setItems((xs) => [
      ...xs,
      prev
        ? { ...prev, id: uid(), name }
        : { id: uid(), name, weighted: weight > 0, sets: [newSet(weight, 15), newSet(weight, 15), newSet(weight, 15)] },
    ]);
  };

  const rename = (it: FreeItem, name: string) => {
    const prev = it.sets.some((s) => s.done) ? null : lastFreeSets(name, history);
    setItem(it.id, (x) => (prev ? { ...x, name, weighted: prev.weighted, sets: prev.sets } : { ...x, name }));
  };

  return (
    <div className="sets">
      <datalist id="abs-list">
        {suggestions.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      {items.map((it) => (
        <div key={it.id} className="card free-item">
          <div className="free-head">
            <input
              className="text-input"
              list="abs-list"
              placeholder="שם התרגיל"
              value={it.name}
              onChange={(e) => rename(it, e.target.value)}
            />
            <button className="icon-btn" aria-label="מחיקה" onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}>
              ✕
            </button>
          </div>
          <div className="chips">
            <button
              className={`chip${it.weighted ? ' on' : ''}`}
              onClick={() => setItem(it.id, (x) => ({ ...x, weighted: !x.weighted }))}
            >
              {it.weighted ? '✓ עם משקל' : '+ משקל'}
            </button>
          </div>
          {it.sets.map((st, i) => (
            <div key={st.id} className={`set-row flat${st.done ? ' done' : ''}`}>
              <div className="set-label">סט {i + 1}</div>
              <div className="set-main">
                {it.weighted && (
                  <Stepper value={st.weight} step={2.5} label="ק״ג" onChange={(v) => setSet(it.id, st.id, { weight: v })} />
                )}
                <Stepper value={st.reps} step={1} label="חזרות / שניות" onChange={(v) => setSet(it.id, st.id, { reps: v })} />
                <CheckBtn done={st.done} onClick={() => setSet(it.id, st.id, { done: !st.done })} />
              </div>
            </div>
          ))}
          <button
            className="btn ghost small"
            onClick={() => {
              const lastSet = it.sets[it.sets.length - 1];
              setItem(it.id, (x) => ({ ...x, sets: [...x.sets, newSet(lastSet?.weight ?? 0, lastSet?.reps ?? 15)] }));
            }}
          >
            + סט
          </button>
        </div>
      ))}
      {quick.length > 0 && (
        <div className="quick-add">
          <span className="editor-label">הוספה מהירה</span>
          <div className="chips">
            {quick.map((name) => (
              <button key={name} className="chip add" onClick={() => addNamed(name)}>
                + {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <button
        className="btn secondary"
        onClick={() => setItems((xs) => [...xs, { id: uid(), name: '', sets: [newSet(0, 15), newSet(0, 15), newSet(0, 15)] }])}
      >
        + תרגיל בטן אחר
      </button>
    </div>
  );
}
