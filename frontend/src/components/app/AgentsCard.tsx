"use client";

import Link from "next/link";
import { AGENT_SLOTS } from "@/lib/mock";
import { useTurbo } from "@/lib/store";
import { AgentGauge } from "./AgentGauge";
import { IconArrowUpRight } from "./Icons";

/** Dashboard gauge, live from the fleet: deploying an agent moves it. */
export function AgentsCard() {
  const { agents } = useTurbo();
  const live = agents.filter((a) => a.status === "live").length;

  return (
    <section className="glass flex flex-col p-5 md:col-span-6 xl:col-span-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="card-title">Agents deployed</h2>
        <Link href="/app/deploy" aria-label="Open Launch & deploy" className="icon-btn glass-soft size-8!">
          <IconArrowUpRight />
        </Link>
      </div>
      <div className="relative mx-auto mt-4 w-full max-w-[300px]">
        <AgentGauge deployed={Math.min(agents.length, AGENT_SLOTS)} slots={AGENT_SLOTS} />
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-[54px] font-light leading-none tracking-[-0.04em] tabular">
            {agents.length}
            <span className="text-[26px] text-acier">/{AGENT_SLOTS}</span>
          </p>
        </div>
      </div>
      <p className="mt-2 text-center text-[13px] text-[#5b5f66]">
        {live} live · {agents.length - live} paused · {Math.max(AGENT_SLOTS - agents.length, 0)} slots free
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-2">
        {agents.slice(0, 6).map((a) => (
          <li key={a.id} className="glass-soft flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px]">
            <span className={`size-1.5 shrink-0 rounded-full ${a.status === "live" ? "bg-[#2fb37a]" : "bg-acier"}`} />
            <span className="truncate">
              {a.parentId ? "↳ " : ""}
              {a.name}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
