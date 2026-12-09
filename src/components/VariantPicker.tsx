import { useState } from 'react';
import type { Equipment, ExerciseDef, Program, WorkoutId } from '../types';
import { useStore } from '../store';
import { fmtDate, targetText, uid } from '../logic/format';
import { lastLogFor } from '../logic/records';
import { estimateState } from '../logic/calibration';
import { Sheet, Stepper } from './ui';

export const fullName = (def: ExerciseDef) => (def.variantLabel ? `${def.name} · ${def.variantLabel}` : def.name);

const EQUIPMENT: { value: Equipment; label: string }[] = [
  { value: 'machine', label: 'מכונה' },
  { value: 'cable', label: 'כבל' },
  { value: 'barbell', label: 'מוט' },
  { value: 'smith', label: 'סמית' },
  { value: 'dumbbell', label: 'משקולות יד' },
  { value: 'plate', label: 'פלטה' },
  { value: 'band', label: 'גומייה' },
  { value: 'bodyweight', label: 'משקל גוף' },
];

const weightless = (e: Equipment) => e === 'band' || e === 'bodyweight';

/** Bottom sheet: the slot's primary exercise, its versions and alternatives, plus adding your own. */
export function VariantPicker({
  open,
  onClose,
  slotId,
  workoutId,
  current,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  slotId: string;
  workoutId: WorkoutId;
  current: string;
  onPick: (exerciseId: string) => void;
}) {
  const { data, patch, get } = useStore();
  const [adding, setAdding] = useState(false);
  const wo = data.program.workouts.find((w) => w.id === workoutId)!;
  const slot = wo.slots.find((s) => s.id === slotId)!;

  const updateSlot = (fn: (variants: string[]) => string[], extra?: (p: Program) => Program) => {
    const d = get();
    let program: Program = {
      ...d.program,
      workouts: d.program.workouts.map((w) => ({
        ...w,
        slots: w.slots.map((s) => (s.id === slotId ? { ...s, variants: fn(s.variants) } : s)),
      })),
    };
    if (extra) program = extra(program);
    patch({ program });
  };

  const remove = (id: string) => {
    if (!confirm('להסיר את החלופה מהרשימה? מה שכבר נרשם בה יישאר בהיסטוריה.')) return;
    updateSlot((v) => v.filter((x) => x !== id));
  };

  return (
    <Sheet open={open} onClose={() => { setAdding(false); onClose(); }} title={adding ? 'חלופה חדשה' : `החלפת ${slot.name}`}>
      {adding ? (
        <CustomForm
          slotName={slot.name}
          onCancel={() => setAdding(false)}
          onSave={(def, startWeight) => {
            const d = get();
            const st = estimateState(slot, def, d, startWeight);
            updateSlot((v) => [...v, def.id], (p) => ({ ...p, exercises: { ...p.exercises, [def.id]: def } }));
            patch({ states: { ...get().states, [def.id]: startWeight != null ? { ...st, manual: true } : st } });
            setAdding(false);
            onPick(def.id);
          }}
        />
      ) : (
        <>
          <p className="muted small-text">לכל תרגיל יש היסטוריה והתקדמות משלו. בפעם הראשונה בחלופה המשקל מוערך לפי התרגיל המקורי ומעוגל כלפי מטה.</p>
          <div className="variant-list">
            {slot.variants.map((id, i) => {
              const def = data.program.exercises[id];
              if (!def) return null;
              const st = data.states[id];
              const last = lastLogFor(data.sessions, id);
              const sub = i === 0
                ? 'התרגיל המקורי'
                : last
                  ? `נעשה לאחרונה ב-${fmtDate(last.session.startedAt)}`
                  : 'פעם ראשונה · סשן כיול';
              const target = st && st.sessions > 0 ? st.blocks.map((b) => targetText(def, b)).join(' | ') : '';
              return (
                <div key={id} className={`variant-item${id === current ? ' on' : ''}`}>
                  <button className="vi-main" onClick={() => (id === current ? onClose() : onPick(id))}>
                    <span className="vi-name">{id === current ? '✓ ' : ''}{fullName(def)}</span>
                    <span className="vi-sub">{sub}{target ? ` · ${target}` : ''}</span>
                  </button>
                  {def.custom && id !== current && (
                    <button className="icon-btn" aria-label="הסרה" onClick={() => remove(id)}>✕</button>
                  )}
                </div>
              );
            })}
          </div>
          <button className="btn" onClick={() => setAdding(true)}>+ חלופה משלי</button>
        </>
      )}
    </Sheet>
  );
}

function CustomForm({
  slotName,
  onCancel,
  onSave,
}: {
  slotName: string;
  onCancel: () => void;
  onSave: (def: ExerciseDef, startWeight?: number) => void;
}) {
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState<Equipment>('machine');
  const [perLeg, setPerLeg] = useState(false);
  const [knowWeight, setKnowWeight] = useState(false);
  const [weight, setWeight] = useState(20);
  const dumbbell = equipment === 'dumbbell';
  const noW = weightless(equipment);

  const save = () => {
    if (!name.trim()) return;
    const def: ExerciseDef = {
      id: `custom-${uid()}`,
      name: name.trim(),
      equipment,
      kind: 'standard',
      increment: dumbbell || noW ? 1 : 2.5,
      perHand: dumbbell || undefined,
      perLeg: perLeg || undefined,
      barWeight: equipment === 'barbell' ? 20 : undefined,
      muscles: [],
      custom: true,
    };
    onSave(def, knowWeight && !noW ? weight : undefined);
  };

  return (
    <div className="custom-form">
      <label className="field">
        <span>שם התרגיל</span>
        <input className="text-input" value={name} placeholder={`למשל: ${slotName} בגרסה אחרת`} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <div className="field">
        <span>ציוד</span>
        <div className="chips">
          {EQUIPMENT.map((e) => (
            <button key={e.value} className={`chip${equipment === e.value ? ' on' : ''}`} onClick={() => setEquipment(e.value)}>
              {e.label}
            </button>
          ))}
        </div>
      </div>
      <div className="chips">
        <button className={`chip${perLeg ? ' on' : ''}`} onClick={() => setPerLeg(!perLeg)}>
          {perLeg ? '✓ ' : ''}רגל אחת בכל פעם
        </button>
        {!noW && (
          <button className={`chip${knowWeight ? ' on' : ''}`} onClick={() => setKnowWeight(!knowWeight)}>
            {knowWeight ? '✓ ' : ''}אני יודעת עם איזה משקל להתחיל
          </button>
        )}
      </div>
      {knowWeight && !noW && (
        <Stepper value={weight} step={dumbbell ? 1 : 2.5} label={dumbbell ? 'ק״ג לכל יד' : 'ק״ג'} onChange={setWeight} />
      )}
      <p className="muted small-text">
        {noW
          ? 'בלי משקל: ההתקדמות היא בעוד חזרות.'
          : knowWeight
            ? 'נתחיל מהמשקל הזה, ומשם ההתקדמות רגילה.'
            : 'האפליקציה תעריך משקל התחלתי לפי התרגיל המקורי, בזהירות.'}
      </p>
      <button className="btn primary" disabled={!name.trim()} onClick={save}>שמירה ובחירה</button>
      <button className="btn ghost" onClick={onCancel}>ביטול</button>
    </div>
  );
}
