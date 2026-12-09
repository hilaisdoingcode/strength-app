/** A short shower of falling flowers (after finishing a workout). Purely decorative. */
const FLOWERS = ['🌸', '🌷', '🌼', '🌸', '💮', '🌸'];

export function Petals() {
  return (
    <div className="petals" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          style={{
            insetInlineStart: `${(i * 37) % 100}%`,
            animationDelay: `${(i % 8) * 0.12}s`,
            animationDuration: `${2.2 + ((i * 7) % 10) / 10}s`,
            fontSize: `${18 + ((i * 5) % 12)}px`,
          }}
        >
          {FLOWERS[i % FLOWERS.length]}
        </span>
      ))}
    </div>
  );
}
