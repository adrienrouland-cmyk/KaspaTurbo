"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { API_MODE, SOMPI_PER_KAS, shortAddr, type AgentRecord, type Renewal } from "@/lib/api";
import { AGENT_SLOTS, VENDOR_LABEL, type Category, type VendorKey } from "@/lib/mock";
import { useTurbo } from "@/lib/store";
import { IconCheck, IconPlus } from "./Icons";
import { VendorLogo } from "./VendorLogo";
import { KAS_EUR, Spinner } from "./WalletBar";

type Template = {
  name: string;
  role: string;
  blurb: string;
  category: Category;
  vendors: VendorKey[];
  cap: number;
  perBill: number;
  approval: number;
};

const TEMPLATES: Template[] = [
  { name: "Infra Payer", role: "Hosting & edge", blurb: "Pays hosting, CDN and cloud invoices on due date.", category: "Infra", vendors: ["cloudflare", "vercel", "aws"], cap: 6000, perBill: 800, approval: 500 },
  { name: "Model Router", role: "LLM & RPC usage", blurb: "Meters LLM and RPC usage, tops up credits before they run dry.", category: "AI / LLM", vendors: ["anthropic", "alchemy", "thirdweb"], cap: 16000, perBill: 2000, approval: 1500 },
  { name: "Growth Buyer", role: "Paid social", blurb: "Funds ad campaigns within a daily budget.", category: "Ads", vendors: ["x"], cap: 12000, perBill: 1500, approval: 1000 },
  { name: "GPU Renter", role: "Training jobs", blurb: "Rents GPU hours for jobs, stops at the cap.", category: "CPU / GPU", vendors: ["nvidia", "aws"], cap: 12000, perBill: 3000, approval: 2000 },
];

const CATEGORIES: Category[] = ["AI / LLM", "CPU / GPU", "Ads", "Marketing agents", "API requests", "Infra"];
const KNOWN_VENDORS = Object.keys(VENDOR_LABEL) as VendorKey[];
const isKnown = (v: string): v is VendorKey => (KNOWN_VENDORS as string[]).includes(v);
const vendorName = (v: string) => (isKnown(v) ? VENDOR_LABEL[v] : v);

function VendorBadge({ v, size = 14 }: { v: string; size?: number }) {
  return isKnown(v) ? (
    <VendorLogo vendor={v} size={size} />
  ) : (
    <span className="text-[11px] font-semibold uppercase" style={{ width: size, textAlign: "center" }}>
      {v[0]}
    </span>
  );
}

function Money({ id, label, value, onChange, invalid, hint }: { id: string; label: string; value: number; onChange: (n: number) => void; invalid?: boolean; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-acier">€</span>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          step={50}
          className="field tabular pl-7!"
          value={Number.isFinite(value) ? value : ""}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        />
      </div>
      {hint && <p className={`mt-1 text-[11.5px] ${invalid ? "text-[#c2453a]" : "text-acier"}`}>{hint}</p>}
    </div>
  );
}

const LIVE = API_MODE === "live";
const kas = (sompiStr?: string | null) => (sompiStr ? Number(sompiStr) / SOMPI_PER_KAS : 0);
const fmtKas = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 });

type Phase = { kind: "idle" } | { kind: "busy" } | { kind: "done"; agent: AgentRecord } | { kind: "error"; message: string };

export function DeployStudio() {
  const { ready, wallet, agents, deploy, setStatus } = useTurbo();
  const top = useRef<HTMLDivElement>(null);

  // 1 · template or custom
  const [pick, setPick] = useState<string>(TEMPLATES[0].name); // template name or "custom"
  const tpl = TEMPLATES.find((t) => t.name === pick);
  const [custom, setCustom] = useState({ name: "", role: "", category: "AI / LLM" as Category, instructions: "" });

  // 2 · mandate
  const [parentId, setParentId] = useState<string>(""); // "" = own wallet funded by master
  const [cap, setCap] = useState(TEMPLATES[0].cap);
  const [perBill, setPerBill] = useState(TEMPLATES[0].perBill);
  const [approval, setApproval] = useState(TEMPLATES[0].approval);
  const [vendors, setVendors] = useState<string[]>(TEMPLATES[0].vendors);
  const [extraVendor, setExtraVendor] = useState("");
  const [renewal, setRenewal] = useState<Renewal>("monthly");
  // live mode: the x402 resource the agent may buy from, and the wallet-enforced budget in KAS
  const [resource, setResource] = useState("");
  const [budgetKas, setBudgetKas] = useState(10);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  const applyTemplate = (name: string) => {
    setPick(name);
    setPhase({ kind: "idle" });
    const t = TEMPLATES.find((x) => x.name === name);
    if (t) {
      setCap(t.cap);
      setPerBill(t.perBill);
      setApproval(t.approval);
      setVendors(t.vendors);
    } else {
      setCap(2000);
      setPerBill(300);
      setApproval(200);
      setVendors([]);
    }
  };

  const toggleVendor = (v: string) => setVendors((xs) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v]));
  const addVendor = () => {
    const v = extraVendor.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (v && !vendors.includes(v)) setVendors((xs) => [...xs, v]);
    setExtraVendor("");
  };

  const parent = agents.find((a) => a.id === parentId);
  // a sub-agent's cap is carved from what its parent has left this month (minus caps already given to siblings)
  const parentRoom = parent
    ? parent.mandate.monthlyCapEur - parent.spentEur - agents.filter((a) => a.parentId === parent.id).reduce((s, a) => s + a.mandate.monthlyCapEur, 0)
    : Infinity;
  const fundingKas = LIVE ? budgetKas : Math.round((Number.isFinite(cap) ? cap : 0) / KAS_EUR);
  const budgetSompi = Number.isFinite(budgetKas) && budgetKas > 0 ? String(Math.round(budgetKas * SOMPI_PER_KAS)) : "";
  const taken = (n: string) => agents.some((a) => a.name.toLowerCase() === n.toLowerCase());
  // templates auto-number on reuse ("Infra Payer 2"); custom names must be unique
  const name = tpl
    ? taken(tpl.name)
      ? `${tpl.name} ${Array.from({ length: AGENT_SLOTS }, (_, i) => i + 2).find((i) => !taken(`${tpl.name} ${i}`))}`
      : tpl.name
    : custom.name.trim();

  const issues = useMemo(() => {
    const out: Record<string, string> = {};
    if (!name) out.name = "Give the agent a name";
    else if (!tpl && taken(name)) out.name = "An agent already has this name";
    if (!(cap > 0)) out.cap = "Set a monthly cap";
    if (!(perBill > 0)) out.perBill = "Set a per-bill cap";
    else if (perBill > cap) out.perBill = "Cannot exceed the monthly cap";
    if (!(approval >= 0)) out.approval = "Set a threshold (0 = approve everything)";
    else if (approval > perBill) out.approval = "Should be at or below the per-bill cap";
    if (LIVE) {
      // the wallet enforces the KAS budget, merchant and resource; EUR fields are saved as policy
      if (!parent && !/^https?:\/\//.test(resource.trim())) out.resource = "Paste the x402 URL of the paid service";
      if (!budgetSompi) out.budget = "Set a budget in KAS";
      else if (parent && Number(budgetSompi) > Number(parent.availableSompi ?? 0))
        out.budget = `Above ${parent.name}'s available ${fmtKas(kas(parent.availableSompi))} KAS`;
    } else {
      if (vendors.length === 0) out.vendors = "Allow at least one vendor";
      if (parent && cap > parentRoom) out.cap = `Above ${parent.name}'s remaining €${parentRoom.toLocaleString("en-US")}`;
      if (!parent && wallet && fundingKas > wallet.balanceKas) out.cap = "Master wallet balance too low";
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, tpl, agents, cap, perBill, approval, vendors, parent, parentRoom, wallet, fundingKas, resource, budgetSompi]);

  const slotsLeft = AGENT_SLOTS - agents.length;
  const blocker = !ready ? "Loading…" : !wallet ? "nowallet" : slotsLeft <= 0 ? "All agent slots are used" : null;
  const canDeploy = !blocker && Object.keys(issues).length === 0 && phase.kind !== "busy";

  const onDeploy = async () => {
    setPhase({ kind: "busy" });
    try {
      const agent = await deploy(
        {
          name,
          role: tpl ? tpl.role : custom.role.trim() || "Custom agent",
          template: tpl ? tpl.name : "custom",
          category: tpl ? tpl.category : custom.category,
          instructions: tpl ? undefined : custom.instructions.trim() || undefined,
          resource: LIVE && !parent ? resource.trim() : undefined,
          mandate: { monthlyCapEur: cap, perBillCapEur: perBill, approvalAboveEur: approval, vendors, renewal, fundingKas, budgetSompi: LIVE ? budgetSompi : undefined },
        },
        parentId || undefined,
      );
      setPhase({ kind: "done", agent });
    } catch (e) {
      setPhase({ kind: "error", message: (e as Error).message });
    }
  };

  const startSubAgent = (id: string) => {
    setParentId(id);
    setPhase({ kind: "idle" });
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const roots = agents.filter((a) => !a.parentId && a.status !== "closed");
  const childrenOf = (id: string) => agents.filter((a) => a.parentId === id);

  return (
    <div ref={top} className="grid scroll-mt-6 grid-cols-1 gap-4 lg:gap-5 xl:grid-cols-12">
      {/* ── 1 · template ── */}
      <section className="glass p-5 sm:p-6 xl:col-span-8">
        <div className="flex items-center justify-between">
          <h2 className="card-title">1 · Choose a template</h2>
          <span className="font-mono text-[11px] text-acier">
            {Math.max(slotsLeft, 0)} of {AGENT_SLOTS} slots free
          </span>
        </div>
        <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => {
            const on = pick === t.name;
            return (
              <li key={t.name}>
                <button
                  onClick={() => applyTemplate(t.name)}
                  aria-pressed={on}
                  className={`glass-soft flex h-full w-full flex-col rounded-2xl p-4 text-left transition hover:bg-white/80 ${on ? "outline outline-1 outline-turbo" : ""}`}
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="flex -space-x-1.5">
                      {t.vendors.map((v) => (
                        <span key={v} className="grid size-8 place-items-center rounded-lg bg-white shadow-[0_2px_8px_-4px_rgba(11,11,12,0.35)]">
                          <VendorLogo vendor={v} size={16} />
                        </span>
                      ))}
                    </div>
                    {on && (
                      <span className="grid size-5 place-items-center rounded-full bg-turbo text-white">
                        <IconCheck size={11} />
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-[15px] font-medium">{t.name}</p>
                  <p className="mt-1 text-[13px] leading-snug text-[#5b5f66]">{t.blurb}</p>
                </button>
              </li>
            );
          })}
          <li className="sm:col-span-2">
            <button
              onClick={() => applyTemplate(pick === "custom" ? TEMPLATES[0].name : "custom")}
              aria-expanded={pick === "custom"}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed py-4 text-[13px] transition hover:bg-white/40 ${pick === "custom" ? "border-turbo text-noir" : "border-acier/50 text-[#5b5f66]"}`}
            >
              {pick === "custom" ? "− Close custom agent" : "+ Custom agent from scratch"}
            </button>
          </li>
        </ul>

        {pick === "custom" && (
          <div className="glass-soft mt-3 grid grid-cols-1 gap-4 rounded-2xl p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <label htmlFor="c-name" className="label">
                Agent name
              </label>
              <input id="c-name" className="field" placeholder="e.g. SaaS Renewer" value={custom.name} aria-invalid={!!issues.name || undefined} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
              {issues.name && <p className="mt-1 text-[11.5px] text-[#c2453a]">{issues.name}</p>}
            </div>
            <div>
              <label htmlFor="c-role" className="label">
                Role
              </label>
              <input id="c-role" className="field" placeholder="e.g. Pays SaaS subscriptions" value={custom.role} onChange={(e) => setCustom({ ...custom, role: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <span className="label">Budget line</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" className="chip" aria-pressed={custom.category === c} onClick={() => setCustom({ ...custom, category: c })}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="c-instr" className="label">
                Instructions
              </label>
              <textarea
                id="c-instr"
                rows={3}
                className="field"
                placeholder="What should this agent pay, when, and what should it never do? e.g. Renew Notion and Linear seats on the 1st, never upgrade plans."
                value={custom.instructions}
                onChange={(e) => setCustom({ ...custom, instructions: e.target.value })}
              />
            </div>
            <p className="text-[12px] text-acier sm:col-span-2">Pick or add the vendors it may pay in the mandate, on the right.</p>
          </div>
        )}
      </section>

      {/* ── 2 · mandate ── */}
      <section className="glass flex flex-col p-5 sm:p-6 xl:col-span-4">
        <h2 className="card-title">2 · Mandate</h2>
        <p className="mt-1 text-[13px] text-[#5b5f66]">{name || "Custom agent"} · spending rules, enforced on Kaspa</p>

        <div className="mt-5 flex flex-col gap-4">
          <div>
            <label htmlFor="m-wallet" className="label">
              Wallet
            </label>
            <select id="m-wallet" className="field" value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">New agent wallet · funded by {wallet?.label ?? "master wallet"}</option>
              {roots.map((a) => (
                <option key={a.id} value={a.id}>
                  Sub-agent of {a.name}
                </option>
              ))}
            </select>
            {parent && !LIVE && <p className="mt-1 text-[11.5px] text-acier">Paid from {parent.name}&apos;s mandate · €{parentRoom.toLocaleString("en-US")} left this month</p>}
            {parent && LIVE && (
              <p className="mt-1 text-[11.5px] text-acier">
                Delegated from {parent.name} · {fmtKas(kas(parent.availableSompi))} KAS available · same service
              </p>
            )}
          </div>

          {LIVE && !parent && (
            <div>
              <label htmlFor="m-resource" className="label">
                Paid service (x402 URL)
              </label>
              <input
                id="m-resource"
                className="field font-mono text-[12.5px]!"
                placeholder="https://merchant.example/route or http://127.0.0.1:4310/..."
                value={resource}
                aria-invalid={!!issues.resource || undefined}
                onChange={(e) => setResource(e.target.value)}
              />
              <p className={`mt-1 text-[11.5px] ${issues.resource ? "text-[#c2453a]" : "text-acier"}`}>
                {issues.resource ?? "The wallet reads its 402 quote and locks this merchant and resource."}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Money id="m-cap" label="Monthly cap" value={cap} onChange={setCap} invalid={!!issues.cap} hint={issues.cap} />
            <Money id="m-bill" label="Per-bill cap" value={perBill} onChange={setPerBill} invalid={!!issues.perBill} hint={issues.perBill} />
          </div>
          <Money id="m-appr" label="Human approval above" value={approval} onChange={setApproval} invalid={!!issues.approval} hint={issues.approval ?? "Bills above this wait for your OK"} />

          <div>
            <span className="label">Allowed vendors{LIVE ? " (policy)" : ""}</span>
            <div className="flex flex-wrap gap-1.5">
              {[...KNOWN_VENDORS, ...vendors.filter((v) => !isKnown(v))].map((v) => (
                <button key={v} type="button" className="chip" aria-pressed={vendors.includes(v)} onClick={() => toggleVendor(v)}>
                  <VendorBadge v={v} size={12} />
                  {vendorName(v)}
                </button>
              ))}
            </div>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addVendor();
              }}
            >
              <input
                className="field h-[34px]! text-[13px]!"
                placeholder="Add a vendor domain, e.g. openrouter.ai"
                value={extraVendor}
                onChange={(e) => setExtraVendor(e.target.value)}
                aria-label="Add a vendor"
              />
              <button type="submit" className="chip shrink-0" aria-label="Add vendor">
                <IconPlus size={13} />
              </button>
            </form>
            {issues.vendors && <p className="mt-1 text-[11.5px] text-[#c2453a]">{issues.vendors}</p>}
          </div>

          <div>
            <span className="label">Renewal</span>
            <div className="seg">
              {(["monthly", "weekly", "one-off"] as Renewal[]).map((r) => (
                <button key={r} type="button" aria-pressed={renewal === r} onClick={() => setRenewal(r)}>
                  {r === "one-off" ? "One-off" : r[0].toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {LIVE ? (
            <div className="rounded-xl bg-noir/[0.04] px-3.5 py-3">
              <label htmlFor="m-budget" className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-[#5b5f66]">{parent ? "Delegated budget, fees included" : "Wallet-enforced budget, fees included"}</span>
                <span className="flex items-center gap-1.5">
                  <input
                    id="m-budget"
                    type="number"
                    min={0}
                    step={0.1}
                    className="field h-8! w-24 text-right tabular"
                    value={Number.isFinite(budgetKas) ? budgetKas : ""}
                    aria-invalid={!!issues.budget || undefined}
                    onChange={(e) => setBudgetKas(e.target.value === "" ? NaN : Number(e.target.value))}
                  />
                  <span className="font-medium">KAS</span>
                </span>
              </label>
              {issues.budget && <p className="mt-1 text-[11.5px] text-[#c2453a]">{issues.budget}</p>}
              <p className="mt-1.5 text-[11px] leading-snug text-acier">
                Enforced by the wallet: budget, merchant, resource. Caps in €, approval and renewal are saved as policy.
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-noir/[0.04] px-3.5 py-3 text-[13px]">
              <span className="text-[#5b5f66]">{parent ? "Carved from parent mandate" : "Locked in mandate UTXO"}</span>
              <span className="tabular font-medium">{fundingKas.toLocaleString("en-US")} KAS</span>
            </div>
          )}
        </div>

        <div className="mt-6 xl:mt-auto xl:pt-6">
          {blocker === "nowallet" ? (
            <p className="mb-2 text-[12.5px] text-[#5b5f66]">
              Create your master wallet first, on the{" "}
              <Link href="/app" className="underline underline-offset-2">
                Dashboard
              </Link>
              .
            </p>
          ) : blocker ? (
            <p className="mb-2 text-[12.5px] text-[#5b5f66]">{blocker}</p>
          ) : null}
          <button className="btn-open w-full justify-center" disabled={!canDeploy} onClick={onDeploy}>
            {phase.kind === "busy" ? (
              <>
                <Spinner /> {LIVE ? "Reading quote & approving mission…" : "Creating wallet & locking mandate…"}
              </>
            ) : parent ? (
              `Deploy sub-agent on Kaspa →`
            ) : (
              "Deploy on Kaspa →"
            )}
          </button>
          {phase.kind === "done" && (
            <div className="mt-3 rounded-xl bg-[#2fb37a]/10 px-3.5 py-3 text-[12.5px]">
              <p className="flex items-center gap-1.5 font-medium text-[#1f7a52]">
                <IconCheck size={12} /> {phase.agent.name} is live
              </p>
              {phase.agent.walletAddress && <p className="mt-1 font-mono text-[11px] text-[#4a4d53]">wallet {shortAddr(phase.agent.walletAddress)}</p>}
              {phase.agent.mandateUtxo ? (
                <p className="font-mono text-[11px] text-[#4a4d53]">mandate {shortAddr(phase.agent.mandateUtxo)}</p>
              ) : (
                <p className="font-mono text-[11px] text-[#4a4d53]">mission {phase.agent.mission?.slice(0, 8)} · {fmtKas(kas(phase.agent.budgetSompi))} KAS</p>
              )}
              {phase.agent.sessionFile && (
                <p className="mt-1 break-all font-mono text-[10.5px] text-[#4a4d53]" title="Pass this file to src/mcp.ts to let an MCP client act for this agent">
                  MCP session · {phase.agent.sessionFile}
                </p>
              )}
            </div>
          )}
          {phase.kind === "error" && <p className="mt-3 text-[12.5px] text-[#c2453a]">Deploy failed: {phase.message}</p>}
          <p className="mt-2 text-center font-mono text-[10.5px] text-acier">{LIVE ? "Connected to the KaspaTurbo API · TN10" : "Demo mode · no backend connected"}</p>
        </div>
      </section>

      {/* ── fleet ── */}
      <section className="glass p-5 sm:p-6 xl:col-span-12">
        <div className="flex items-center justify-between">
          <h2 className="card-title">Your fleet</h2>
          <span className="font-mono text-[11px] text-acier">{agents.length} agents</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13.5px]">
            <thead>
              <tr className="kicker">
                <th className="pb-3 font-normal">Agent</th>
                <th className="pb-3 font-normal">Wallet</th>
                <th className="pb-3 font-normal">Vendors</th>
                <th className="pb-3 font-normal">Status</th>
                <th className="pb-3 font-normal">Cap used this month</th>
                <th className="pb-3 font-normal" />
              </tr>
            </thead>
            <tbody className="divide-y divide-noir/[0.06]">
              {roots.flatMap((a) => [a, ...childrenOf(a.id)]).map((a) => {
                const live = a.availableSompi !== undefined;
                const used = live ? kas(a.spentSompi) : a.spentEur;
                const capOf = live ? kas(a.budgetSompi) : a.mandate.monthlyCapEur;
                const pct = capOf > 0 ? Math.min(100, Math.round((used / capOf) * 100)) : 0;
                const sub = !!a.parentId;
                return (
                  <tr key={a.id}>
                    <td className="py-3.5">
                      <div className={`flex items-center gap-2 ${sub ? "pl-5" : ""}`}>
                        {sub && <span className="text-acier">↳</span>}
                        <div>
                          <p className="font-medium">{a.name}</p>
                          <p className="text-[12px] text-[#5b5f66]">{sub ? `Sub-agent · ${a.role}` : a.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 font-mono text-[11.5px] text-[#4a4d53]" title={a.walletAddress}>
                      {shortAddr(a.walletAddress)}
                    </td>
                    <td className="py-3.5">
                      <div className="flex gap-1.5">
                        {a.mandate.vendors.length === 0 && a.resource && (
                          <span className="font-mono text-[11px] text-[#4a4d53]" title={a.resource}>
                            {new URL(a.resource).host}
                          </span>
                        )}
                        {a.mandate.vendors.slice(0, 4).map((v) => (
                          <span key={v} title={vendorName(v)} className="grid size-7 place-items-center rounded-md bg-white/80">
                            <VendorBadge v={v} />
                          </span>
                        ))}
                        {a.mandate.vendors.length > 4 && <span className="self-center text-[11px] text-acier">+{a.mandate.vendors.length - 4}</span>}
                      </div>
                    </td>
                    <td className="py-3.5">
                      <button
                        disabled={a.status === "closed"}
                        onClick={() => setStatus(a.id, a.status === "live" ? "paused" : "live")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/60 px-2.5 py-1 text-[12px] transition hover:bg-white"
                        title={a.status === "live" ? "Pause agent" : "Resume agent"}
                      >
                        <span className={`size-1.5 rounded-full ${a.status === "live" ? "bg-[#2fb37a]" : "bg-acier"}`} />
                        {a.status === "live" ? "Live" : a.status === "closed" ? "Closed" : "Paused"}
                      </button>
                    </td>
                    <td className="w-[28%] py-3.5">
                      <div className="flex items-center gap-3">
                        {(!live || a.budgetSompi !== undefined) && <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-noir/[0.08]">
                          <div className={`h-full rounded-full ${pct >= 90 ? "bg-turbo" : "bg-noir"}`} style={{ width: `${pct}%` }} />
                        </div>}
                        <span className="ml-auto text-right font-mono text-[11px] text-[#5b5f66]">
                          {live ? `${fmtKas(used)} TKAS spent` : `€${(used / 1000).toFixed(1)}K / €${(capOf / 1000).toFixed(1)}K`}
                        </span>
                      </div>
                      {live && <p className="mt-1 text-right font-mono text-[11px] text-[#4a4d53]">{fmtKas(kas(a.availableSompi))} TKAS available</p>}
                    </td>
                    <td className="py-3.5 text-right">
                      {!sub && a.status !== "closed" && (
                        <button className="chip" onClick={() => startSubAgent(a.id)}>
                          <IconPlus size={12} /> Sub-agent
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
