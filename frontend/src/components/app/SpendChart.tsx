"use client";

import { useState } from "react";
import { useWidth } from "./useWidth";

type Pt = [number, number];

/** Monotone cubic path (no overshoot), Fritsch–Carlson tangents. */
function smoothPath(pts: Pt[]) {
  const n = pts.length;
  if (n < 2) return "";
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  t[n - 1] = m[n - 2];
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + h * t[i]} ${pts[i + 1][0] - h},${pts[i + 1][1] - h * t[i + 1]} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

const cumulative = (a: number[]) => a.reduce<number[]>((acc, v, i) => (acc.push((acc[i - 1] ?? 0) + v), acc), []);

const H = 210;
const PAD = { l: 38, r: 14, t: 14, b: 26 };

/** Month-to-date cumulative spend: this month (ink) vs last month (faint), crosshair on hover. */
export function SpendChart({ daily, prev, month = "Nov", prevMonth = "Oct" }: { daily: number[]; prev: number[]; month?: string; prevMonth?: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const cur = cumulative(daily);
  const old = cumulative(prev);
  const days = daily.length;
  const yMax = Math.ceil(Math.max(cur[days - 1], old[days - 1]) / 15) * 15;
  const iw = Math.max(w - PAD.l - PAD.r, 10);
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (i / (days - 1)) * iw;
  const y = (v: number) => PAD.t + ih - (v / yMax) * ih;

  const curPts = cur.map((v, i) => [x(i), y(v)] as Pt);
  const oldPts = old.map((v, i) => [x(i), y(v)] as Pt);
  const curD = smoothPath(curPts);
  const area = `${curD} L${x(days - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, yMax / 3, (2 * yMax) / 3, yMax];
  const xTicks = [0, 6, 13, 20, days - 1];

  const active = hover ?? days - 1;
  const ax = x(active);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * (days - 1));
    setHover(Math.min(days - 1, Math.max(0, i)));
  };

  const tipLeft = Math.min(Math.max(ax - 80, PAD.l), w - 172);

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={w} height={H} role="img" aria-label={`Cumulative spend, ${month} 1 to ${days}: €${cur[days - 1].toFixed(1)}K vs €${old[days - 1].toFixed(1)}K in ${prevMonth}`}>
        <defs>
          <linearGradient id="spend-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#0b0b0c" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0b0b0c" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke="#0b0b0c" strokeOpacity={t === 0 ? 0.14 : 0.06} />
            <text x={PAD.l - 10} y={y(t) + 3.5} textAnchor="end" className="fill-acier font-mono text-[10px]">
              {t === 0 ? "0" : `${t}K`}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === days - 1 ? "end" : "middle"} className="fill-acier font-mono text-[10px]">
            {i + 1} {month}
          </text>
        ))}

        <path d={smoothPath(oldPts)} fill="none" stroke="#8b9099" strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray="3 4" />
        <path d={area} fill="url(#spend-area)" />
        <path d={curD} fill="none" stroke="#0b0b0c" strokeWidth="2" strokeLinecap="round" />

        <line x1={ax} x2={ax} y1={PAD.t} y2={y(0)} stroke="#0b0b0c" strokeOpacity="0.22" />
        <circle cx={ax} cy={y(old[active])} r="3.5" fill="#fff" stroke="#8b9099" strokeWidth="1.5" />
        <circle cx={ax} cy={y(cur[active])} r="5.5" fill="var(--turbo)" stroke="#fff" strokeWidth="2" />

        <rect
          x={PAD.l}
          y={0}
          width={iw}
          height={H}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          style={{ cursor: "crosshair", touchAction: "pan-y" }}
        />
      </svg>

      <div
        className="pointer-events-none absolute top-0 w-[158px] rounded-xl bg-white/90 px-3 py-2 text-[12px] shadow-[0_8px_24px_-12px_rgba(11,11,12,0.35)] backdrop-blur"
        style={{ left: tipLeft, transform: "translateY(-6px)", opacity: hover === null ? 0 : 1, transition: "opacity .12s" }}
      >
        <p className="font-mono text-[10px] uppercase tracking-wider text-acier">
          {month} {active + 1} · day €{daily[active].toFixed(2)}K
        </p>
        <p className="mt-1 flex justify-between">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-turbo" />
            {month}
          </span>
          <span className="tabular font-medium">€{cur[active].toFixed(1)}K</span>
        </p>
        <p className="flex justify-between text-[#5b5f66]">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full border border-acier" />
            {prevMonth}
          </span>
          <span className="tabular">€{old[active].toFixed(1)}K</span>
        </p>
      </div>
    </div>
  );
}
