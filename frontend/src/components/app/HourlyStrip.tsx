"use client";

import { useState } from "react";
import { useWidth } from "./useWidth";

const H = 76;

/** Payments per hour over the last 24h, dark-stage bars with a hover readout. */
export function HourlyStrip({ data, nowHour = 16 }: { data: number[]; nowHour?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data);
  const slot = w / data.length;
  const bw = Math.max(slot - 3, 2);
  const hourOf = (i: number) => (nowHour - (data.length - 1 - i) + 24) % 24;
  const total = data.reduce((s, v) => s + v, 0);
  const shown = hover ?? data.length - 1;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-[12px]">
        <p className="text-alu">
          <span className="tabular text-craie">{total}</span> payments settled · last 24h
        </p>
        <p className="font-mono text-[10.5px] text-acier">
          {String(hourOf(shown)).padStart(2, "0")}:00 · <span className="text-craie">{data[shown]}</span> payments
        </p>
      </div>
      <div ref={ref} className="mt-3 w-full">
        <svg width={w} height={H + 16} role="img" aria-label={`Payments per hour over the last 24 hours, ${total} total`}>
          <line x1="0" x2={w} y1={H} y2={H} stroke="#F3F2EE" strokeOpacity="0.12" />
          {data.map((v, i) => {
            const h = Math.max((v / max) * (H - 6), v ? 3 : 1);
            const on = i === shown;
            return (
              <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={i * slot} y={0} width={slot} height={H + 16} fill="transparent" />
                <rect x={i * slot + 1.5} y={H - h} width={bw} height={h} rx="2" fill={on ? "#FF6A13" : "#F3F2EE"} fillOpacity={on ? 1 : v ? 0.22 : 0.08} />
                {i % 4 === 3 && (
                  <text x={i * slot + slot / 2} y={H + 13} textAnchor="middle" fill="#8b9099" className="font-mono text-[9.5px]">
                    {String(hourOf(i)).padStart(2, "0")}h
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
