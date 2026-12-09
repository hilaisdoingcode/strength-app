/** A short shower of falling, twinkling glitter (after finishing a workout). Purely decorative. */
const COLORS = ['#e8c468', '#f3dc95', '#d4a238', '#8F1563', '#d27fa4', '#f8e3ec', '#ffffff', '#c9a6ff'];
const SHAPES = ['star', 'diamond', 'dot', 'star', 'strip'] as const;

export function Glitter() {
  return (
    <div className="glitter" aria-hidden>
      {Array.from({ length: 46 }, (_, i) => {
        const shape = SHAPES[i % SHAPES.length];
        const size = shape === 'dot' ? 5 + (i % 3) : shape === 'strip' ? 4 : 8 + ((i * 7) % 9);
        return (
          <span
            key={i}
            className={`g-${shape}`}
            style={{
              insetInlineStart: `${(i * 23 + (i % 5) * 7) % 100}%`,
              width: size,
              height: shape === 'strip' ? 11 : size,
              background: COLORS[(i * 3) % COLORS.length],
              animationDelay: `${(i % 12) * 0.09}s, ${(i % 4) * 0.15}s`,
              animationDuration: `${2.4 + ((i * 13) % 14) / 10}s, ${0.5 + (i % 5) / 10}s`,
            }}
          />
        );
      })}
    </div>
  );
}
