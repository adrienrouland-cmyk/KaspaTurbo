import Link from "next/link";
import { AgentsCard } from "@/components/app/AgentsCard";
import { AllocationBars } from "@/components/app/AllocationBars";
import { IconArrowUpRight, IconCheck } from "@/components/app/Icons";
import { PageHeader } from "@/components/app/PageHeader";
import { SpendChart } from "@/components/app/SpendChart";
import { VendorLogo } from "@/components/app/VendorLogo";
import { WalletBar } from "@/components/app/WalletBar";
import {
  ALLOCATION_K,
  DAILY_SPEND_K,
  DAILY_SPEND_PREV_K,
  PAID_TODAY,
  TODAY_LABEL,
  TOTALS,
  fmtEur,
} from "@/lib/mock";

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

/** Big number: integer part in ink, decimals and unit recede (Finlo-style). */
function Figure({ value, unit = "K", size = "text-[52px]", digits = 1 }: { value: number; unit?: string; size?: string; digits?: number }) {
  const [int, dec] = value.toFixed(digits).split(".");
  return (
    <p className={`${size} tabular font-light leading-none tracking-[-0.04em]`}>
      <span className="text-[0.55em] align-[0.55em] text-acier">€</span>
      {Number(int).toLocaleString("en-US")}
      <span className="text-acier">.{dec}</span>
      <span className="ml-1 text-[0.45em] font-normal tracking-normal text-acier">{unit}</span>
    </p>
  );
}

function CardHead({ title, href, children }: { title: string; href?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 className="card-title">{title}</h2>
      <div className="flex items-center gap-2">
        {children}
        {href && (
          <Link href={href} aria-label={`Open ${title}`} className="icon-btn glass-soft size-8!">
            <IconArrowUpRight />
          </Link>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const todayK = PAID_TODAY.reduce((s, b) => s + b.amount, 0) / 1000;
  const mtd = sum(DAILY_SPEND_K);
  const prevMtd = sum(DAILY_SPEND_PREV_K);
  const delta = ((mtd - prevMtd) / prevMtd) * 100;

  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      <PageHeader kicker={TODAY_LABEL} title="Overview" sub="Your payment agents, what they paid and where the money went." />
      <WalletBar />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 lg:gap-5">
        {/* Today's bills + month chart */}
        <section className="glass p-5 md:col-span-12 xl:col-span-8 sm:p-6">
          <CardHead title="Today's bills" href="/app">
            <span className="glass-soft hidden rounded-full px-3 py-1.5 font-mono text-[11px] text-[#5b5f66] sm:inline">Nov 2026</span>
          </CardHead>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <Figure value={todayK} digits={2} />
              <p className="mt-3 text-[13px] text-[#5b5f66]">
                {PAID_TODAY.length} bills paid today by {new Set(PAID_TODAY.map((b) => b.agent)).size} agents
              </p>
            </div>
            <div className="flex gap-8">
              <div>
                <p className="kicker">Month to date</p>
                <p className="mt-1.5 text-[22px] font-normal tabular tracking-[-0.02em]">€{mtd.toFixed(1)}K</p>
              </div>
              <div>
                <p className="kicker">vs Oct</p>
                <p className="mt-1.5 text-[22px] font-normal tabular tracking-[-0.02em]">
                  <span className="text-[15px] text-acier">↗</span> +{delta.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
          <div className="mt-6">
            <SpendChart daily={DAILY_SPEND_K} prev={DAILY_SPEND_PREV_K} />
          </div>
          <div className="mt-1 flex gap-5 pl-[38px] text-[12px] text-[#5b5f66]">
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-4 rounded bg-noir" /> November, cumulative
            </span>
            <span className="flex items-center gap-2">
              <span className="h-0 w-4 border-t-[1.5px] border-dashed border-acier" /> October
            </span>
          </div>
        </section>

        {/* Total expenses */}
        <section className="glass flex flex-col p-5 md:col-span-6 xl:col-span-4 sm:p-6">
          <CardHead title="Total expenses" />
          <p className="mt-1 text-[13px] text-[#5b5f66]">Since {TOTALS.since}</p>
          <div className="mt-6 xl:mt-auto xl:pt-8">
            <Figure value={TOTALS.sinceLaunchK} size="text-[56px]" />
          </div>
          <dl className="mt-8 grid grid-cols-3 gap-2">
            {[
              ["Bills settled", TOTALS.billsSettled.toLocaleString("en-US")],
              ["Avg settle", `${TOTALS.avgSettleSeconds}s`],
              ["Network fees", `€${TOTALS.networkFeesEur}`],
            ].map(([k, v]) => (
              <div key={k} className="glass-soft rounded-2xl px-3 py-3">
                <dt className="text-[11.5px] text-[#5b5f66]">{k}</dt>
                <dd className="mt-1 text-[17px] tabular tracking-[-0.01em]">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 font-mono text-[10.5px] text-acier">Settled on Kaspa · fees across all bills</p>
        </section>

        <AgentsCard />

        {/* Money allocation */}
        <section className="glass p-5 md:col-span-12 xl:col-span-8 sm:p-6">
          <CardHead title="Money allocation">
            <span className="glass-soft rounded-full px-3 py-1.5 font-mono text-[11px] text-[#5b5f66]">This month · €{mtd.toFixed(1)}K</span>
          </CardHead>
          <p className="mt-1 text-[13px] text-[#5b5f66]">Where your agents spent, by budget line</p>
          <div className="mt-4">
            <AllocationBars data={ALLOCATION_K} />
          </div>
        </section>

        {/* Paid today: vendor logos */}
        <section className="glass p-5 md:col-span-12 sm:p-6">
          <CardHead title="Paid today" href="/app">
            <span className="hidden font-mono text-[11px] text-acier sm:inline">Every bill is a Kaspa transaction</span>
          </CardHead>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {PAID_TODAY.map((b) => (
              <li key={b.tx} className="glass-soft group flex flex-col rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-white shadow-[0_4px_12px_-6px_rgba(11,11,12,0.3)]">
                    <VendorLogo vendor={b.vendor} size={20} />
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-[#2fb37a]/12 px-2 py-0.5 text-[10.5px] font-medium text-[#1f7a52]">
                    <IconCheck size={11} /> Paid
                  </span>
                </div>
                <p className="mt-4 text-[14px] font-medium">{b.label}</p>
                <p className="text-[12px] text-[#5b5f66]">{b.category}</p>
                <p className="mt-3 text-[20px] tabular tracking-[-0.02em]">{fmtEur(b.amount)}</p>
                <p className="mt-1 truncate text-[11.5px] text-[#5b5f66]">
                  {b.agent} · <span className="tabular">{b.time}</span>
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-acier" title={b.tx}>
                  {b.tx}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
