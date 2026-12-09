import { useStore } from '../store';
import { targetText } from '../logic/format';
import { ExerciseEditor } from './ExerciseEditor';

/** All workouts → slots → versions, each expandable to its editor. */
export function ProgramList() {
  const { data } = useStore();
  return (
    <div className="program">
      {data.program.workouts.map((w) => (
        <div key={w.id} className={`program-workout w-${w.id}`}>
          <h3 className="section-title">
            <span className="hero-letter small">{w.id}</span> {w.name}
          </h3>
          {w.slots.flatMap((slot) =>
            slot.variants.map((id) => {
              const def = data.program.exercises[id];
              const st = data.states[id];
              // Alternatives appear here once they have a prescription of their own.
              if (!def || (!st && def.kind !== 'free')) return null;
              return (
                <details key={id} className="card program-ex">
                  <summary>
                    <span className="ex-name">
                      {def.name}
                      {def.variantLabel && <span className="ex-variant"> · {def.variantLabel}</span>}
                    </span>
                    <span className="ex-sub">{def.kind === 'free' ? 'חופשי' : st!.blocks.map((b) => targetText(def, b)).join(' | ')}</span>
                  </summary>
                  <ExerciseEditor exerciseId={id} />
                </details>
              );
            }),
          )}
        </div>
      ))}
    </div>
  );
}
