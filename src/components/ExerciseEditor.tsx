import type { BandLevel, BlockTarget, ExerciseDef } from '../types';
import { useStore } from '../store';
import { BAND_LABEL, blockLabel, fmtW, platesPerSide } from '../logic/format';
import { bandRange } from '../logic/progression';
import { Stepper } from './ui';

const INCREMENTS = [1, 1.25, 2, 2.5, 5];

/** Edit an exercise's next prescription and its settings. Changes are saved immediately. */
export function ExerciseEditor({ exerciseId }: { exerciseId: string }) {
  const { data, patch, get } = useStore();
  const def = data.program.exercises[exerciseId];
  const state = data.states[exerciseId];

  if (def.kind === 'free') {
    return <p className="muted">תרגילי בטן חופשיים: בוחרים או מקלידים את התרגילים בכל אימון, בלי התקדמות אוטומטית.</p>;
  }

  const setDef = (p: Partial<ExerciseDef>) => {
    const cur = get();
    patch({ program: { ...cur.program, exercises: { ...cur.program.exercises, [exerciseId]: { ...def, ...p } } } });
  };
  const setBlock = (id: string, p: Partial<BlockTarget>) => {
    const cur = get();
    const st = cur.states[exerciseId];
    const blocks = st.blocks.map((b) => (b.id === id ? { ...b, ...p, failStreak: 0 } : b));
    patch({ states: { ...cur.states, [exerciseId]: { ...st, blocks, reasons: ['עודכן ידנית.'], manual: true } } });
  };

  const isPullup = def.kind === 'pullup' && def.equipment !== 'assisted';
  const weightStep = def.increment;

  return (
    <div className="editor">
      {state.blocks.map((b) => (
        <div key={b.id} className="editor-block">
          {blockLabel(b) && <div className="editor-block-title">{blockLabel(b)}</div>}
          {isPullup && (
            <div className="chips">
              {(['thick', 'medium', 'thin', 'none'] as BandLevel[]).map((band) => (
                <button
                  key={band}
                  className={`chip${b.band === band ? ' on' : ''}`}
                  onClick={() => {
                    const [repMin, repMax] = bandRange(band);
                    setBlock(b.id, { band, repMin, repMax, reps: Math.min(Math.max(b.reps, repMin), repMax) });
                  }}
                >
                  {BAND_LABEL[band]}
                </button>
              ))}
            </div>
          )}
          <div className="editor-grid">
            <Stepper small label="סטים" value={b.sets} step={1} min={1} onChange={(v) => setBlock(b.id, { sets: v })} />
            <Stepper small label="חזרות" value={b.reps} step={1} min={1} onChange={(v) => setBlock(b.id, { reps: v })} />
            {!isPullup && (
              <Stepper
                small
                label={def.equipment === 'assisted' ? 'סיוע (ק״ג)' : def.perHand ? 'ק״ג לכל יד' : 'ק״ג'}
                value={b.weight}
                step={weightStep}
                onChange={(v) => setBlock(b.id, { weight: v })}
              />
            )}
            <Stepper small label="טווח: מינימום" value={b.repMin} step={1} min={1} onChange={(v) => setBlock(b.id, { repMin: v })} />
            <Stepper small label="טווח: מקסימום" value={b.repMax} step={1} min={b.repMin} onChange={(v) => setBlock(b.id, { repMax: v })} />
          </div>
          {def.barWeight != null && (
            <PlatesLine total={b.weight} bar={def.barWeight} />
          )}
        </div>
      ))}

      {!isPullup && (
        <div className="editor-row">
          <span className="editor-label">קפיצת משקל{def.perHand ? ' (לכל יד)' : ''}</span>
          <div className="chips">
            {INCREMENTS.map((i) => (
              <button key={i} className={`chip${def.increment === i ? ' on' : ''}`} onClick={() => setDef({ increment: i })}>
                {i}
              </button>
            ))}
          </div>
        </div>
      )}

      {def.barWeight != null && (
        <div className="editor-row">
          <span className="editor-label">משקל המוט</span>
          <Stepper small value={def.barWeight} step={2.5} onChange={(v) => setDef({ barWeight: v })} />
        </div>
      )}

      {def.warmups?.map((w, i) => (
        <div key={i} className="editor-row">
          <span className="editor-label">סט חימום</span>
          <div className="editor-grid two">
            <Stepper small label="ק״ג" value={w.weight} step={def.increment} onChange={(v) => setDef({ warmups: def.warmups!.map((x, j) => (j === i ? { ...x, weight: v } : x)) })} />
            <Stepper small label="חזרות" value={w.reps} step={1} min={1} onChange={(v) => setDef({ warmups: def.warmups!.map((x, j) => (j === i ? { ...x, reps: v } : x)) })} />
          </div>
        </div>
      ))}

      {def.complex && (
        <div className="editor-row">
          <span className="editor-label">משקל הירידה: אחוז מהמשקל הראשי</span>
          <Stepper
            small
            value={Math.round(def.complex.dropRatio * 100)}
            step={1}
            min={10}
            onChange={(v) => setDef({ complex: { ...def.complex!, dropRatio: v / 100 } })}
          />
        </div>
      )}

      {def.finisher && (
        <div className="editor-row">
          <span className="editor-label">{def.finisher.label} (חזרות, בלי התקדמות)</span>
          <Stepper small value={def.finisher.reps} step={1} min={1} onChange={(v) => setDef({ finisher: { ...def.finisher!, reps: v } })} />
        </div>
      )}
    </div>
  );
}

export function PlatesLine({ total, bar }: { total: number; bar: number }) {
  const p = platesPerSide(total, bar);
  if (!p) return <div className="plates">המשקל נמוך ממשקל המוט ({fmtW(bar)})</div>;
  return (
    <div className="plates">
      לכל צד:{' '}
      {p.plates.length ? p.plates.map((x, i) => <span key={i} className="plate">{x}</span>) : <span>מוט ריק</span>}
      {p.remainder > 0 && <span className="muted"> (חסר {p.remainder})</span>}
    </div>
  );
}
