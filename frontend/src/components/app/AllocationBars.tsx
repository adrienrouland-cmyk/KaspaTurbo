"use client";

import { useState } from "react";
import { useWidth } from "./useWidth";

type Row = { category: string; value: number };

const H = 230;
const PAD = { t: 30, b: 46 };

/** Spend by category this month. One hue; the selected bar (largest by default) carries the accent. */
export function AllocationBars({ data }: { data: Row[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const max = Math.max(...data.map((d) => d.value));
  const top = data.findIndex((d) => d.value === max);
  const sel = hover ?? top;

  const slot = w / data.length;
  const bw = Math.min(56, slot * 0.56);
  const ih = H - PAD.t - PAD.b;
  const base = H - PAD.b;

  // 4px rounded data-end, square at the baseline
  const bar = (x: number, h: number) => {
    const r = Math.min(6, h / 2);
    const y = base - h;
    return `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${base} Z`;
  };

  return (
    <div ref={ref} className="w-full select-none">
      <svg width={w} height={H} role="img" aria-label={data.map((d) => `${d.category} €${d.value}K`).join(", ")}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={0} x2={w} y1={base - f * ih} y2={base - f * ih} stroke="#0b0b0c" strokeOpacity="0.05" />
        ))}
        <line x1={0} x2={w} y1={base} y2={base} stroke="#0b0b0c" strokeOpacity="0.14" />

        {data.map((d, i) => {
          const h = (d.value / max) * ih;
          const x = i * slot + (slot - bw) / 2;
          const on = i === sel;
          return (
            <g key={d.category} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} style={{ cursor: "default" }}>
              <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" />
              <path d={bar(x, h)} fill={on ? "var(--turbo)" : "#0b0b0c"} fillOpacity={on ? 1 : 0.16} style={{ transition: "fill-opacity .15s" }} />
              {on && (
                <text x={x + bw / 2} y={base - h - 10} textAnchor="middle" className="fill-noir text-[13px] font-medium tabular">
                  €{d.value.toFixed(1)}K
                </text>
              )}
              <text x={x + bw / 2} y={base + 18} textAnchor="middle" className={`text-[11.5px] ${on ? "fill-noir font-medium" : "fill-[#5b5f66]"}`}>
                {slot < 92 ? d.category.split(" ")[0] : d.category}
              </text>
              <text x={x + bw / 2} y={base + 34} textAnchor="middle" className="fill-acier font-mono text-[10px]">
                {Math.round((d.value / total) * 100)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
