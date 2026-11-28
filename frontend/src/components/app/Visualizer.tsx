"use client";

import Link from "next/link";
import { useState } from "react";
import { AGENTS, FLOWS, HOURLY_PAYMENTS, MANDATE_UTXO, PAID_TODAY, VENDOR_LABEL, fmtEur } from "@/lib/mock";
import { FlowMap } from "./FlowMap";
import { HourlyStrip } from "./HourlyStrip";
import { VendorLogo } from "./VendorLogo";

function AgentPanel({ id }: { id: string }) {
  const a = AGENTS.find((x) => x.id === id)!;
  const flows = FLOWS.filter((f) => f.agent === id).sort((p, q) => q.valueK - p.valueK);
  const today = PAID_TODAY.filter((b) => b.agent === a.name);
  const pct = a.spentK / a.monthlyCapK;

  return (
    <aside className="stage-panel flex flex-col rounded-[20px] p-5" aria-live="polite">
      <p className="kicker">Selected agent</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <h3 className="text-[24px] font-medium tracking-[-0.03em]">{a.name}</h3>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[12px]">
          <span className={`size-1.5 rounded-full ${a.status === "live" ? "pulse-dot bg-[#5FD39A]" : "bg-acier"}`} />
          {a.status === "live" ? "Live" : "Paused"}
        </span>
      </div>
      <p className="text-[13px] text-acier">{a.role}</p>

      <div className="mt-6">
        <div className="flex items-baseline justify-between">
          <p className="text-[34px] font-light leading-none tracking-[-0.04em] tabular">
            €{a.spentK.toFixed(1)}
            <span className="text-[16px] text-acier">K</span>
          </p>
          <p className="font-mono text-[11px] text-acier">of €{a.monthlyCapK}K cap</p>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className={`h-full rounded-full ${pct >= 0.9 ? "bg-turbo" : "bg-craie"}`} style={{ width: `${Math.min(pct, 1) * 100}%` }} />
        </div>
        {pct >= 0.9 && <p className="mt-2 text-[12px] text-turbo">{Math.round(pct * 100)}% of mandate used, new bills will need approval</p>}
      </div>

      <p className="kicker mt-7">Paid to · this month</p>
      <ul className="mt-3 flex flex-col gap-2.5">
        {flows.map((f) => (
          <li key={f.vendor} className="flex items-center gap-3 text-[13px]">
            <span className="grid size-8 place-items-center rounded-lg bg-white/[0.06] text-craie">
              <VendorLogo vendor={f.vendor} size={15} />
            </span>
            <span className="flex-1">{VENDOR_LABEL[f.vendor]}</span>
            <span className="tabular">€{f.valueK.toFixed(1)}K</span>
          </li>
        ))}
      </ul>

      <p className="kicker mt-7">Today</p>
      {today.length ? (
        <ul className="mt-3 flex flex-col divide-y divide-white/[0.06] text-[12.5px]">
          {today.map((b) => (
            <li key={b.tx} className="flex items-center justify-between py-2">
              <span className="font-mono text-[11px] text-acier">{b.time}</span>
              <span className="flex-1 px-3">{b.label}</span>
              <span className="tabular">{fmtEur(b.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[12.5px] text-acier">No payment today{a.status === "paused" ? ", agent paused" : ""}.</p>
      )}

      <div className="mt-7 rounded-xl bg-white/[0.04] px-3.5 py-3">
        <p className="font-mono text-[10.5px] text-acier">Mandate UTXO</p>
        <p className="mt-1 font-mono text-[12px]">{MANDATE_UTXO[a.id]}</p>
        <p className="mt-1.5 text-[11.5px] text-acier">Spending rules enforced on Kaspa, not by the agent.</p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 xl:mt-auto xl:pt-6">
        <button className="btn-ghost-dark">{a.status === "live" ? "Pause" : "Resume"}</button>
        <Link href="/app/deploy" className="btn-open justify-center">
          Edit mandate
        </Link>
      </div>
    </aside>
  );
}

export function Visualizer() {
  const [selected, setSelected] = useState("ag-02");

  return (
    <section className="stage p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <h2 className="text-[15px] font-medium">Payment flow</h2>
          <span className="rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[10.5px] text-acier">This month</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-acier">
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-5 rounded bg-craie/60" /> Width = monthly spend
          </span>
          <span className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-craie" /> Payment in flight
          </span>
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-5 rounded bg-turbo" /> Selected agent
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col">
          <FlowMap selected={selected} onSelect={setSelected} />
          <div className="mt-2 border-t border-white/[0.06] px-1 pt-4">
            <HourlyStrip data={HOURLY_PAYMENTS} />
          </div>
        </div>
        <AgentPanel id={selected} />
      </div>
    </section>
  );
}
