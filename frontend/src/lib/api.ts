/**
 * Turbo Finance API client.
 *
 * Set NEXT_PUBLIC_TURBO_API (e.g. http://127.0.0.1:8787) to call the KaspaTurbo
 * API (`npm run api` at the repository root, src/api.ts). Without it, every call
 * runs in demo mode: same shapes, fake Kaspa addresses, state kept in this browser
 * (localStorage) so the pitch demo survives a reload.
 *
 * Backend contract (see ../../../API_CONTRACTS.md, sompi amounts as decimal strings):
 *   GET  /wallets/master                 → MasterWallet | 404 when none yet
 *   POST /wallets/master                 → MasterWallet   (creates the encrypted TN10 wallet)
 *   GET  /agents                         → AgentRecord[]
 *   POST /agents          DeployRequest  → AgentRecord    (approves a mission: resource, merchant, budget)
 *   POST /agents/:id/sub-agents  DeployRequest → AgentRecord (delegates part of the parent's budget)
 *   POST /agents/:id/pause | /resume     → AgentRecord
 */

import type { VendorKey } from "./mock";

export type MasterWallet = {
  label: string; // "Account 1"
  address: string; // kaspa:... or kaspatest:...
  balanceKas: number;
  balanceSompi?: string | null; // live mode; null when the indexer is unreachable
  network?: string;
};

export type Renewal = "monthly" | "weekly" | "one-off";

export type Mandate = {
  monthlyCapEur: number;
  perBillCapEur: number;
  approvalAboveEur: number;
  vendors: string[]; // VendorKey or a custom domain (e.g. "openrouter.ai")
  renewal: Renewal;
  fundingKas: number;
  budgetSompi?: string; // the wallet-enforced cap, fees included (live mode)
};

export type DeployRequest = {
  name: string;
  role: string;
  template: string; // template name or "custom"
  category: string;
  instructions?: string;
  resource?: string; // x402 URL the agent may buy from (live mode, root agents)
  mandate: Mandate;
};

export type AgentRecord = {
  id: string;
  parentId?: string;
  name: string;
  role: string;
  category: string;
  status: "live" | "paused" | "closed";
  walletAddress: string;
  mandateUtxo: string; // empty when the mandate is enforced by the local wallet
  mandate: Mandate;
  spentEur: number;
  // live mode only
  mission?: string;
  resource?: string;
  payTo?: string;
  sessionFile?: string;
  budgetSompi?: string;
  availableSompi?: string;
  spentSompi?: string;
  enforced?: string[];
};

export const SOMPI_PER_KAS = 100_000_000;

const BASE = process.env.NEXT_PUBLIC_TURBO_API?.replace(/\/$/, "");
export const API_MODE: "live" | "demo" = BASE ? "live" : "demo";

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `${init?.method ?? "GET"} ${path} → ${res.status}`);
  }
  return res.json() as Promise<T>;
}

/* ───────────── demo mode ───────────── */

const KEY = "turbo-demo-v1";
type DemoState = { wallet: MasterWallet | null; agents: AgentRecord[] };

const SEED_AGENTS: AgentRecord[] = [
  seedAgent("ag-01", "Infra Payer", "Hosting & edge", "Infra", 6000, 4200, ["cloudflare", "vercel", "aws"], "qzm8…41ua"),
  seedAgent("ag-02", "Model Router", "LLM & RPC usage", "AI / LLM", 16000, 15300, ["anthropic", "alchemy", "thirdweb"], "qr2v…c9le"),
  seedAgent("ag-03", "Growth Buyer", "Paid social", "Ads", 12000, 9400, ["x"], "qp6k…h3xd"),
  { ...seedAgent("ag-04", "GPU Renter", "Training jobs", "CPU / GPU", 12000, 9700, ["nvidia"], "qq0s…m7rn"), status: "paused" },
];

function seedAgent(id: string, name: string, role: string, category: string, cap: number, spent: number, vendors: VendorKey[], utxo: string): AgentRecord {
  return {
    id,
    name,
    role,
    category,
    status: "live",
    walletAddress: `kaspa:${utxo.slice(0, 4)}…${utxo.slice(-4)}`,
    mandateUtxo: `kaspa:${utxo}`,
    mandate: { monthlyCapEur: cap, perBillCapEur: Math.round(cap / 8), approvalAboveEur: Math.round(cap / 12), vendors, renewal: "monthly", fundingKas: Math.round(cap / 0.088) },
    spentEur: spent,
  };
}

const read = (): DemoState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {}
  return { wallet: null, agents: SEED_AGENTS };
};
const write = (s: DemoState) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const B32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const fakeAddr = () => `kaspa:q${Array.from({ length: 61 }, () => B32[Math.floor(Math.random() * 32)]).join("")}`;
export const shortAddr = (a: string) => (a.includes("…") ? a : `${a.slice(0, 10)}…${a.slice(-4)}`);

export function resetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/* ───────────── public API ───────────── */

export async function getMasterWallet(): Promise<MasterWallet | null> {
  if (BASE) {
    const res = await fetch(`${BASE}/wallets/master`, { cache: "no-store" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GET /wallets/master → ${res.status}`);
    return res.json();
  }
  return read().wallet;
}

export async function createMasterWallet(): Promise<MasterWallet> {
  if (BASE) return http<MasterWallet>("/wallets/master", { method: "POST", body: "{}" });
  await wait(1400);
  const s = read();
  const wallet: MasterWallet = { label: "Account 1", address: fakeAddr(), balanceKas: 412_600 };
  write({ ...s, wallet });
  return wallet;
}

export async function listAgents(): Promise<AgentRecord[]> {
  if (BASE) return http<AgentRecord[]>("/agents");
  return read().agents;
}

export async function deployAgent(req: DeployRequest, parentId?: string): Promise<AgentRecord> {
  if (BASE) {
    const path = parentId ? `/agents/${parentId}/sub-agents` : "/agents";
    return http<AgentRecord>(path, { method: "POST", body: JSON.stringify(req) });
  }
  await wait(900);
  const s = read();
  const walletAddress = fakeAddr();
  const agent: AgentRecord = {
    id: `ag-${Date.now().toString(36)}`,
    parentId,
    name: req.name,
    role: req.role,
    category: req.category,
    status: "live",
    walletAddress,
    mandateUtxo: fakeAddr(),
    mandate: req.mandate,
    spentEur: 0,
  };
  const wallet = s.wallet ? { ...s.wallet, balanceKas: Math.max(0, s.wallet.balanceKas - (parentId ? 0 : req.mandate.fundingKas)) } : s.wallet;
  write({ wallet, agents: [...s.agents, agent] });
  return agent;
}

export async function setAgentStatus(id: string, status: "live" | "paused"): Promise<AgentRecord> {
  if (BASE) return http<AgentRecord>(`/agents/${id}/${status === "live" ? "resume" : "pause"}`, { method: "POST", body: "{}" });
  const s = read();
  const agents = s.agents.map((a) => (a.id === id ? { ...a, status } : a));
  write({ ...s, agents });
  return agents.find((a) => a.id === id)!;
}
