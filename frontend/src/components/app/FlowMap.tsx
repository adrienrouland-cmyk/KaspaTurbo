"use client";

import { useState, useSyncExternalStore } from "react";
import { TurboMark } from "@/components/brand/TurboMark";
import { AGENT_SLOTS, AGENTS, FLOWS, TREASURY, VENDOR_LABEL, type VendorKey } from "@/lib/mock";
import { useWidth } from "./useWidth";
import { VendorLogo } from "./VendorLogo";

const H = 540;
const PILL = { w: 184, h: 60 };
const TURBO = "#FF6A13";
const CRAIE = "#F3F2EE";

const VENDORS: VendorKey[] = ["cloudflare", "vercel", "aws", "anthropic", "alchemy", "thirdweb", "x", "nvidia"];
const vendorTotal = (v: VendorKey) => FLOWS.filter((f) => f.vendor === v).reduce((s, f) => s + f.valueK, 0);

/** Deterministic jitter so the dithered orb ring renders the same on server and client. */
const jitter = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1;

const MOTION_Q = "(prefers-reduced-motion: no-preference)";
/** True when animation is allowed; false on the server so SSR markup has no particles. */
function useMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(MOTION_Q);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(MOTION_Q).matches,
    () => false,
  );
}

/** Payments in flight: dots riding the path. Count follows volume. */
function Particles({ d, n, color, dur = 3.4 }: { d: string; n: number; color: string; dur?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, k) => (
        <circle key={k} r="2.4" fill={color}>
          <animateMotion dur={`${dur}s`} begin={`${-(k * dur) / n}s`} repeatCount="indefinite" path={d} />
        </circle>
      ))}
    </>
  );
}

export function FlowMap({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (id: string) => void;
}) {
  const [ref, measured] = useWidth<HTMLDivElement>(900);
  const W = Math.max(measured, 720);
  const motion = useMotion();
  const [hoverVendor, setHoverVendor] = useState<VendorKey | null>(null);

  // treasury orb
  const R = 54;
  const ox = Math.max(120, W * 0.12);
  const oy = H / 2;

  // agent column (+1 row for free slots)
  const ax = W * 0.42;
  const rows = AGENTS.length + 1;
  const rowY = (i: number) => 66 + (i * (H - 132)) / (rows - 1);
  const agentPos = Object.fromEntries(AGENTS.map((a, i) => [a.id, rowY(i)]));

  // vendor arc, bulging right like a fan
  const vendorPos = Object.fromEntries(
    VENDORS.map((v, j) => {
      const y = 44 + (j * (H - 88)) / (VENDORS.length - 1);
      const t = (y - oy) / (H / 2);
      return [v, { x: W - 150 - 52 * t * t, y }];
    }),
  ) as Record<VendorKey, { x: number; y: number }>;

  const maxAgent = Math.max(...AGENTS.map((a) => a.spentK));
  const maxFlow = Math.max(...FLOWS.map((f) => f.valueK));

  const trunk = (ay: number) => {
    const theta = Math.atan2(ay - oy, ax - ox) * 0.9;
    const sx = Math.round((ox + R * Math.cos(theta)) * 100) / 100;
    const sy = Math.round((oy + R * Math.sin(theta)) * 100) / 100;
    const ex = ax - PILL.w / 2;
    const mx = (sx + ex) / 2;
    return `M${sx},${sy} C${mx},${sy} ${mx},${ay} ${ex},${ay}`;
  };
  const branch = (ay: number, v: VendorKey) => {
    const sx = ax + PILL.w / 2;
    const { x, y } = vendorPos[v];
    const ex = x - 22;
    const mx = (sx + ex) / 2;
    return `M${sx},${ay} C${mx},${ay} ${mx},${y} ${ex},${y}`;
  };

  const ringDots = Array.from({ length: 140 }, (_, i) => {
    const a = (i / 140) * Math.PI * 2;
    const r = R + 8 + Math.abs(jitter(i)) * 12;
    const q = (n: number) => Math.round(n * 100) / 100; // server and client Math.sin differ in the last digits
    return { x: q(ox + r * Math.cos(a)), y: q(oy + r * Math.sin(a)), s: q(0.8 + Math.abs(jitter(i + 7)) * 1.4) };
  });

  const selectedAgent = AGENTS.find((a) => a.id === selected);

  return (
    <div ref={ref} className="w-full overflow-x-auto">
      <svg width={W} height={H} role="img" aria-label="Payment flow map: treasury funds each agent's mandate, agents pay vendors">
        <defs>
          <radialGradient id="orb-fill" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#4a4c52" />
            <stop offset="55%" stopColor="#1a1b1e" />
            <stop offset="100%" stopColor="#0b0b0c" />
          </radialGradient>
          <radialGradient id="orb-halo">
            <stop offset="55%" stopColor={TURBO} stopOpacity="0.10" />
            <stop offset="100%" stopColor={TURBO} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ── links: treasury → agents ── */}
        {AGENTS.map((a) => {
          const d = trunk(agentPos[a.id]);
          const on = a.id === selected;
          return (
            <g key={a.id}>
              <path d={d} fill="none" stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 0.85 : 0.16} strokeWidth={1 + (a.spentK / maxAgent) * 6} strokeLinecap="round" />
              {motion && a.status === "live" && <Particles d={d} n={Math.max(1, Math.round(a.spentK / 4))} color={on ? TURBO : CRAIE} dur={4} />}
            </g>
          );
        })}
        <path d={trunk(rowY(rows - 1))} fill="none" stroke={CRAIE} strokeOpacity="0.12" strokeDasharray="2 6" />

        {/* ── links: agents → vendors ── */}
        {FLOWS.map((f) => {
          const agent = AGENTS.find((a) => a.id === f.agent)!;
          const d = branch(agentPos[f.agent], f.vendor);
          const on = f.agent === selected || f.vendor === hoverVendor;
          return (
            <g key={`${f.agent}-${f.vendor}`}>
              <path d={d} fill="none" stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 0.8 : 0.14} strokeWidth={1 + (f.valueK / maxFlow) * 5} strokeLinecap="round" />
              {motion && agent.status === "live" && <Particles d={d} n={Math.max(1, Math.round(f.valueK / 3))} color={on ? TURBO : CRAIE} />}
            </g>
          );
        })}

        {/* ── treasury orb ── */}
        <circle cx={ox} cy={oy} r={R + 52} fill="url(#orb-halo)" />
        <circle cx={ox} cy={oy} r={R + 34} fill="none" stroke={CRAIE} strokeOpacity="0.06" />
        <circle cx={ox} cy={oy} r={R + 52} fill="none" stroke={CRAIE} strokeOpacity="0.04" />
        <g className="orb-spin">
          {ringDots.map((p, i) => (
            <rect key={i} x={p.x} y={p.y} width={p.s} height={p.s} fill={i % 23 === 0 ? TURBO : CRAIE} fillOpacity={i % 23 === 0 ? 0.9 : 0.45} />
          ))}
        </g>
        <circle cx={ox} cy={oy} r={R} fill="url(#orb-fill)" stroke={CRAIE} strokeOpacity="0.14" />
        <g transform={`translate(${ox - 22} ${oy - 22})`} style={{ color: CRAIE }}>
          <TurboMark size={44} small title="Treasury" />
        </g>
        <text x={ox} y={oy + R + 76} textAnchor="middle" fill={CRAIE} className="text-[13px] font-medium">
          Treasury
        </text>
        <text x={ox} y={oy + R + 93} textAnchor="middle" fill="#8b9099" className="font-mono text-[10.5px]">
          {TREASURY.kas.toLocaleString("en-US")} KAS · {TREASURY.mandates} mandates
        </text>

        {/* ── agents ── */}
        {AGENTS.map((a) => {
          const y = agentPos[a.id];
          const x = ax - PILL.w / 2;
          const on = a.id === selected;
          const pct = a.spentK / a.monthlyCapK;
          return (
            <g
              key={a.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${a.name}, ${a.status}, €${a.spentK}K of €${a.monthlyCapK}K`}
              onClick={() => onSelect(a.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(a.id)}
              style={{ cursor: "pointer", outline: "none" }}
            >
              {on && <rect x={x - 5} y={y - PILL.h / 2 - 5} width={PILL.w + 10} height={PILL.h + 10} rx="18" fill={TURBO} fillOpacity="0.08" />}
              <rect x={x} y={y - PILL.h / 2} width={PILL.w} height={PILL.h} rx="14" fill={on ? "#221a15" : "#16171a"} stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 0.9 : 0.12} />
              <circle cx={x} cy={y} r="3.5" fill="#0b0b0c" stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 1 : 0.4} />
              <circle cx={x + PILL.w} cy={y} r="3.5" fill="#0b0b0c" stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 1 : 0.4} />
              <circle cx={x + 18} cy={y - 9} r="3" fill={a.status === "live" ? "#5FD39A" : "#8b9099"} />
              <text x={x + 28} y={y - 5} fill={CRAIE} className="text-[13.5px] font-medium">
                {a.name}
              </text>
              <text x={x + PILL.w - 14} y={y - 5} textAnchor="end" fill="#8b9099" className="font-mono text-[10px]">
                {Math.round(pct * 100)}%
              </text>
              <text x={x + 14} y={y + 12} fill="#8b9099" className="font-mono text-[10.5px]">
                €{a.spentK}K / €{a.monthlyCapK}K cap
              </text>
              <rect x={x + 14} y={y + 19} width={PILL.w - 28} height="2.5" rx="1.25" fill={CRAIE} fillOpacity="0.1" />
              <rect x={x + 14} y={y + 19} width={(PILL.w - 28) * Math.min(pct, 1)} height="2.5" rx="1.25" fill={pct >= 0.9 ? TURBO : CRAIE} fillOpacity={pct >= 0.9 ? 1 : 0.7} />
            </g>
          );
        })}
        <a href="/app/deploy" aria-label="Deploy an agent in a free slot">
          <rect x={ax - PILL.w / 2} y={rowY(rows - 1) - 22} width={PILL.w} height="44" rx="14" fill="transparent" stroke={CRAIE} strokeOpacity="0.2" strokeDasharray="3 4" />
          <text x={ax} y={rowY(rows - 1) + 4} textAnchor="middle" fill="#8b9099" className="text-[12.5px]">
            + {AGENT_SLOTS - AGENTS.length} free slots
          </text>
        </a>

        {/* ── vendors ── */}
        {VENDORS.map((v) => {
          const { x, y } = vendorPos[v];
          const on = v === hoverVendor || FLOWS.some((f) => f.vendor === v && f.agent === selected);
          return (
            <g key={v} onPointerEnter={() => setHoverVendor(v)} onPointerLeave={() => setHoverVendor(null)}>
              <rect x={x - 24} y={y - 24} width={150} height={48} fill="transparent" />
              <circle cx={x} cy={y} r="20" fill="#1b1c1f" stroke={on ? TURBO : CRAIE} strokeOpacity={on ? 0.9 : 0.16} />
              <g transform={`translate(${x - 10} ${y - 10})`} style={{ color: CRAIE }} opacity={on || !selectedAgent ? 1 : 0.55}>
                <VendorLogo vendor={v} size={20} />
              </g>
              <text x={x + 30} y={y - 2} fill={CRAIE} fillOpacity={on ? 1 : 0.7} className="text-[12.5px] font-medium">
                {VENDOR_LABEL[v]}
              </text>
              <text x={x + 30} y={y + 13} fill="#8b9099" className="font-mono text-[10.5px]">
                €{vendorTotal(v).toFixed(1)}K
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
