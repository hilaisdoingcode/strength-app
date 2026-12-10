import { useStore } from '../store';
import { themeOf } from '../logic/theme';

/** A short shower of falling emojis after finishing a workout (✨, flowers or leaves, by theme). Decorative. */
export function Glitter() {
  const { data } = useStore();
  const items = themeOf(data.meta.theme).falling;
  return (
    <div className="glitter" aria-hidden>
      {Array.from({ length: 30 }, (_, i) => (
        <span
          key={i}
          style={{
            insetInlineStart: `${(i * 29 + (i % 4) * 9) % 96}%`,
            fontSize: `${16 + ((i * 7) % 18)}px`,
            animationDelay: `${(i % 10) * 0.11}s, ${(i % 4) * 0.15}s`,
            animationDuration: `${2.4 + ((i * 13) % 14) / 10}s, ${0.6 + (i % 5) / 10}s`,
          }}
        >
          {items[i % items.length]}
        </span>
      ))}
    </div>
  );
}
