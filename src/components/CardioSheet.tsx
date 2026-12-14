import { useState } from 'react';
import type { CardioLog, CardioType } from '../types';
import { useStore } from '../store';
import { CARDIO_TYPES } from '../logic/body';
import { toDay } from '../logic/cycle';
import { uid } from '../logic/format';
import { Sheet, Stepper } from './ui';

/** Log (or edit) a cardio or pilates workout. */
export function CardioSheet({ open, onClose, edit, date }: { open: boolean; onClose: () => void; edit?: CardioLog; date?: string }) {
  if (!open) return null;
  return <CardioForm key={edit?.id ?? 'new'} onClose={onClose} edit={edit} day={date} />;
}

function CardioForm({ onClose, edit, day }: { onClose: () => void; edit?: CardioLog; day?: string }) {
  const { get, patch } = useStore();
  const last = get().body.cardio[get().body.cardio.length - 1];
  const [type, setType] = useState<CardioType>(edit?.type ?? last?.type ?? 'walk');
  const [date, setDate] = useState(edit?.date ?? day ?? toDay());
  const [minutes, setMinutes] = useState(edit?.minutes ?? last?.minutes ?? 30);
  const [kcal, setKcal] = useState(edit?.kcal ?? 0);
  const [km, setKm] = useState(edit?.km ?? 0);
  const [note, setNote] = useState(edit?.note ?? '');
  const today = toDay();

  const save = () => {
    const item: CardioLog = {
      id: edit?.id ?? uid(),
      date,
      type,
      minutes,
      kcal: kcal > 0 ? kcal : undefined,
      km: km > 0 ? km : undefined,
      note: note.trim() || undefined,
    };
    const body = get().body;
    const cardio = [...body.cardio.filter((c) => c.id !== item.id), item].sort((a, b) => a.date.localeCompare(b.date));
    patch({ body: { ...body, cardio } });
    onClose();
  };

  const remove = () => {
    if (!edit || !confirm('למחוק את האימון הזה?')) return;
    const body = get().body;
    patch({ body: { ...body, cardio: body.cardio.filter((c) => c.id !== edit.id) } });
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={edit ? 'עריכת אימון' : 'אירובי / פילאטיס'}>
      <div className="custom-form">
        <div className="chips">
          {CARDIO_TYPES.map((c) => (
            <button key={c.value} className={`chip${type === c.value ? ' on' : ''}`} onClick={() => setType(c.value)}>
              {c.icon} {c.label}
            </button>
          ))}
        </div>
        <label className="field">
          <span>תאריך</span>
          <input className="text-input" type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <Stepper value={minutes} step={5} min={1} label="דקות" onChange={setMinutes} />
        <Stepper value={kcal} step={10} label="קלוריות שנשרפו (לא חובה)" onChange={setKcal} />
        {(type === 'walk' || type === 'run' || type === 'bike' || type === 'swim' || km > 0) && (
          <Stepper value={km} step={0.5} label="ק״מ (לא חובה)" onChange={setKm} />
        )}
        <input className="text-input" placeholder="הערה (לא חובה)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn primary" onClick={save}>שמירה</button>
        {edit && <button className="btn ghost small danger" onClick={remove}>מחיקה</button>}
      </div>
    </Sheet>
  );
}
