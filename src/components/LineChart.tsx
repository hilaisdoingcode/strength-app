import { daysBetween } from '../logic/cycle';
import { fmtNum } from '../logic/format';

export interface Series {
  points: { date: string; v: number }[];
  color: string;
  /** Draw a line through the points. */
  line?: boolean;
  /** Draw a dot at each point. */
  dots?: boolean;
  width?: number;
}

const W = 320;
const H = 150;
const PAD = { l: 34, r: 10, t: 10, b: 22 };

const shortDate = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}`;

/** A tiny time-series chart (no library). Time runs left to right. */
export function LineChart({ series, bands }: { series: Series[]; bands?: { from: string; to: string }[] }) {
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return null;
  const dates = all.map((p) => p.date).sort();
  const d0 = dates[0];
  const span = Math.max(1, daysBetween(d0, dates[dates.length - 1]));
  let lo = Math.min(...all.map((p) => p.v));
  let hi = Math.max(...all.map((p) => p.v));
  if (hi - lo < 1) {
    lo -= 0.5;
    hi += 0.5;
  }
  const pad = (hi - lo) * 0.1;
  lo -= pad;
  hi += pad;
  const x = (d: string) => PAD.l + (daysBetween(d0, d) / span) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} style={{ direction: 'ltr' }} role="img">
      {bands?.map((b, i) => {
        const x1 = Math.max(PAD.l, x(b.from));
        const x2 = Math.min(W - PAD.r, x(b.to));
        return x2 > x1 ? <rect key={i} x={x1} y={PAD.t} width={x2 - x1} height={H - PAD.t - PAD.b} className="chart-band" /> : null;
      })}
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart-grid" />
          <text x={PAD.l - 4} y={y(t) + 3} className="chart-tick" textAnchor="end">
            {fmtNum(Math.round(t * 10) / 10)}
          </text>
        </g>
      ))}
      <text x={PAD.l} y={H - 6} className="chart-tick">{shortDate(dates[0])}</text>
      <text x={W - PAD.r} y={H - 6} className="chart-tick" textAnchor="end">{shortDate(dates[dates.length - 1])}</text>
      {series.map((s, i) => (
        <g key={i}>
          {s.line && s.points.length > 1 && (
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={s.points.map((p) => `${x(p.date)},${y(p.v)}`).join(' ')}
            />
          )}
          {s.dots && s.points.map((p, j) => <circle key={j} cx={x(p.date)} cy={y(p.v)} r={3} fill={s.color} />)}
        </g>
      ))}
    </svg>
  );
}
