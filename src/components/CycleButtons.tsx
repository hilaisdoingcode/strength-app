import { useStore } from '../store';
import { cycleOn, normalizePeriods, toDay } from '../logic/cycle';

/** One-tap "period started today" / "period ended today" (each can be undone the same day). */
export function CycleButtons() {
  const { data, patch, get } = useStore();
  const today = toDay();
  const periods = data.body.periods;
  const ends = data.body.periodEnds;
  const cyc = cycleOn(periods, today, ends);
  const startedToday = periods.includes(today);
  const togglePeriod = () => {
    const body = get().body;
    const e = { ...body.periodEnds };
    if (startedToday) delete e[today];
    patch({ body: { ...body, periodEnds: e, periods: startedToday ? body.periods.filter((p) => p !== today) : normalizePeriods([...body.periods, today]) } });
  };
  // The latest period is recent and has no end yet (or ended today) → offer "ended today".
  const latest = cyc && !startedToday && cyc.day <= 10 ? cyc.lastStart : null;
  const endedToday = !!latest && ends[latest] === today;
  const showEnd = !!latest && (!ends[latest] || endedToday);
  const toggleEnd = () => {
    if (!latest) return;
    const body = get().body;
    const e = { ...body.periodEnds };
    if (endedToday) delete e[latest];
    else e[latest] = today;
    patch({ body: { ...body, periodEnds: e } });
  };

  return (
    <div className="cycle-btns">
      {showEnd ? (
        <button className={`btn small ${endedToday ? 'ghost' : 'soft'}`} onClick={toggleEnd}>
          {endedToday ? '✓ סומן שהמחזור נגמר היום (ביטול)' : 'המחזור נגמר היום'}
        </button>
      ) : (
        <button className={`btn small ${startedToday ? 'ghost' : 'soft'}`} onClick={togglePeriod}>
          {startedToday ? '✓ סומן שהמחזור התחיל היום (ביטול)' : 'המחזור התחיל היום'}
        </button>
      )}
    </div>
  );
}
