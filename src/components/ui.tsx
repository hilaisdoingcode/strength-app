import { useEffect, useState, type ReactNode } from 'react';
import { fmtNum, round2 } from '../logic/format';

export function Stepper({
  value,
  onChange,
  step,
  min = 0,
  label,
  small,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  label?: string;
  small?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text != null) {
      const n = parseFloat(text.replace(',', '.'));
      if (!isNaN(n) && n >= min) onChange(round2(n));
    }
    setText(null);
  };
  return (
    <div className={`stepper${small ? ' small' : ''}`}>
      {label && <span className="stepper-label">{label}</span>}
      <div className="stepper-row">
        <button type="button" className="step-btn" aria-label="הוספה" onClick={() => onChange(round2(value + step))}>
          +
        </button>
        <input
          className="step-val"
          inputMode="decimal"
          value={text ?? fmtNum(value)}
          onFocus={(e) => {
            setText(fmtNum(value));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <button
          type="button"
          className="step-btn"
          aria-label="הפחתה"
          onClick={() => onChange(Math.max(min, round2(value - step)))}
        >
          −
        </button>
      </div>
    </div>
  );
}

export function Header({ title, sub, onBack, end }: { title: string; sub?: string; onBack?: () => void; end?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="topbar-side">
        {onBack && (
          <button className="icon-btn" onClick={onBack} aria-label="חזרה">
            →
          </button>
        )}
      </div>
      <div className="topbar-title">
        <h1>{title}</h1>
        {sub && <div className="topbar-sub">{sub}</div>}
      </div>
      <div className="topbar-side end">{end}</div>
    </header>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
