"use client";

import { useId, useState } from "react";
import { SIDE_TEXT } from "@/components/app/side-text";
import { formatPercent, formatScore, MEETS_TARGET, scoreReturn, SIDES, type Side } from "@/lib/deal";

const COLOR: Record<Side, string> = { flip: "var(--chart-flip)", rental: "var(--chart-rental)" };

/** The real scoring function, with the return given as a multiple of the minimum. Plot the full curve before display rounding. */
const scoreAt = (p: number, ratio: number) => scoreReturn(ratio, 1, p);

const MOST = 4;
const W = 340, H = 206, LEFT = 28, RIGHT = 50, TOP = 10, BOTTOM = 38;
const x = (ratio: number) => LEFT + (ratio / MOST) * (W - LEFT - RIGHT);
const y = (score: number) => TOP + (1 - score / 100) * (H - TOP - BOTTOM);
const path = (p: number) =>
  Array.from({ length: 101 }, (_, i) => (i / 100) * MOST).map((r, i) => `${i ? "L" : "M"}${x(r).toFixed(1)} ${y(scoreAt(p, r)).toFixed(1)}`).join("");

const times = (ratio: number) => `${ratio.toFixed(2).replace(/\.?0+$/, "")}×`;

/** Where each curve's name goes. Kept a line apart, because she can make the two curves end in the same place. */
function nameHeights(curves: Record<Side, number>): Record<Side, number> {
  const at = { flip: y(scoreAt(curves.flip, MOST)), rental: y(scoreAt(curves.rental, MOST)) };
  const lower: Side = at.flip >= at.rental ? "flip" : "rental";
  const upper: Side = lower === "flip" ? "rental" : "flip";
  return { ...at, [lower]: Math.max(at[lower], at[upper] + 14) };
}

/** How a return turns into a score. Drag, hover or use the arrow keys to read any point. */
export function ScoreCurves({ minimums, curves }: { minimums: Record<Side, number>; curves: Record<Side, number> }) {
  const [ratio, setRatio] = useState(1.5);
  const id = useId();
  const names = nameHeights(curves);
  const steeper = curves.rental > curves.flip ? "The rental curve is steeper." : curves.flip > curves.rental ? "The flip curve is steeper." : "Both curves are the same.";
  return (
    <figure className="max-w-md">
      <figcaption className="text-sm text-muted-foreground">Base scores relative to your minimum</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full touch-pan-y text-[12px]"
        role="img"
        aria-label={`Line chart. Both base curves cross a score of 50 where the return equals your minimum. ${steeper}`}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const at = (((event.clientX - box.left) / box.width) * W - LEFT) / (W - LEFT - RIGHT);
          setRatio(Math.round(Math.min(1, Math.max(0, at)) * MOST * 20) / 20);
        }}
      >
        {[0, 25, 75, 100].map((score) => (
          <g key={score}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(score)} y2={y(score)} stroke="var(--border)" />
            <text x={LEFT - 5} y={y(score) + 4} textAnchor="end" fill="var(--muted-foreground)">{score}</text>
          </g>
        ))}
        <text x={LEFT - 5} y={y(MEETS_TARGET) + 4} textAnchor="end" fill="var(--foreground)" fontWeight={600}>50</text>
        <line x1={LEFT} x2={W - RIGHT} y1={y(MEETS_TARGET)} y2={y(MEETS_TARGET)} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" />
        <line x1={x(1)} x2={x(1)} y1={TOP} y2={H - BOTTOM} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" />
        {[0, 1, 2, 3, 4].map((r) => (
          <text key={r} x={x(r)} y={H - BOTTOM + 15} textAnchor="middle" fill={r === 1 ? "var(--foreground)" : "var(--muted-foreground)"} fontWeight={r === 1 ? 600 : 400}>
            {times(r)}
          </text>
        ))}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 4} textAnchor="middle" fill="var(--muted-foreground)">Return, as a multiple of your minimum</text>

        <line x1={x(ratio)} x2={x(ratio)} y1={TOP} y2={H - BOTTOM} stroke="var(--foreground)" strokeOpacity={0.35} />
        {SIDES.map((side) => (
          <g key={side}>
            <path d={path(curves[side])} fill="none" stroke={COLOR[side]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(ratio)} cy={y(scoreAt(curves[side], ratio))} r={4.5} fill={COLOR[side]} stroke="var(--card)" strokeWidth={2} />
            <text x={W - RIGHT + 5} y={names[side] + 4} fill="var(--foreground)" fontWeight={500}>{SIDE_TEXT[side].name}</text>
          </g>
        ))}
      </svg>

      <label htmlFor={id} className="mt-1 block text-sm font-medium">
        Return at {times(ratio)} your minimum
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={MOST}
        step={0.05}
        value={ratio}
        aria-valuetext={`${times(ratio)} your minimum. ${SIDES.map((side) => `${SIDE_TEXT[side].name} score ${formatScore(scoreAt(curves[side], ratio))}`).join(", ")}`}
        onChange={(event) => setRatio(Number(event.target.value))}
        className="h-11 w-full cursor-pointer rounded accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring"
      />
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {SIDES.map((side) => (
          <div key={side}>
            <dt className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-4 rounded" style={{ background: COLOR[side] }} />
              {SIDE_TEXT[side].name}, {formatPercent(ratio * minimums[side])} return
            </dt>
            <dd className="font-semibold">scores {formatScore(scoreAt(curves[side], ratio))}</dd>
          </div>
        ))}
      </dl>

      <details className="mt-1">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded text-sm font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring">
          Show as a table
        </summary>
        <table className="w-full max-w-sm text-sm tabular-nums">
          <caption className="text-left font-medium">Base scores</caption>
          <thead>
            <tr className="text-right text-muted-foreground">
              <th scope="col" className="py-1 text-left font-normal">Return</th>
              {SIDES.map((side) => <th key={side} scope="col" className="py-1 font-normal">{SIDE_TEXT[side].name} score</th>)}
            </tr>
          </thead>
          <tbody>
            {[0.5, 0.75, 1, 1.25, 1.5, 2, 3, 3.5, 4].map((r) => (
              <tr key={r} className="border-t text-right">
                <th scope="row" className="py-1 text-left font-normal">{r === 1 ? "Your minimum" : `${times(r)} your minimum`}</th>
                {SIDES.map((side) => <td key={side} className="py-1 font-medium">{formatScore(scoreAt(curves[side], r))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
