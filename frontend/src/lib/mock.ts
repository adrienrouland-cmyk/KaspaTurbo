/**
 * Demo data for the dashboard. Shapes are what the backend should return;
 * swap these constants for API calls when the endpoints exist.
 * Amounts are in EUR (thousands where the name says K).
 */

export type AgentStatus = "live" | "paused";

export type Agent = {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  monthlyCapK: number; // mandate cap, K EUR / month
  spentK: number; // spent this month, K EUR
  vendors: string[];
};

export type PaidBill = {
  vendor: VendorKey;
  label: string;
  category: Category;
  agent: string;
  amount: number; // EUR
  time: string; // HH:mm, local
  tx: string; // Kaspa tx id (shortened for display)
};

export type Category = "AI / LLM" | "CPU / GPU" | "Ads" | "Marketing agents" | "API requests" | "Infra";

export type VendorKey = "cloudflare" | "vercel" | "x" | "thirdweb" | "alchemy" | "aws" | "anthropic" | "nvidia";

export const TODAY_LABEL = "Saturday, 28 November";

/** Daily spend this month (Nov 1 to today), K EUR. Last value = today. */
export const DAILY_SPEND_K = [
  0.92, 1.08, 1.41, 1.22, 0.84, 0.71, 1.63, 1.31, 1.52, 1.18, 2.24, 1.12, 0.93, 0.82, 1.44, 1.71, 1.49, 1.33,
  2.42, 1.58, 1.09, 0.94, 2.12, 1.47, 1.38, 1.62, 1.24, 1.84,
];

/** Daily spend last month (Oct), same day range, K EUR. */
export const DAILY_SPEND_PREV_K = [
  0.81, 0.96, 1.18, 1.1, 0.77, 0.68, 1.34, 1.2, 1.29, 1.02, 1.61, 1.05, 0.88, 0.74, 1.27, 1.5, 1.31, 1.18, 1.66,
  1.39, 1.0, 0.85, 1.52, 1.31, 1.22, 1.4, 1.12, 1.3,
];

export const TOTALS = {
  sinceLaunchK: 412.7,
  since: "Mar 2026",
  billsSettled: 1284,
  avgSettleSeconds: 1.1,
  networkFeesEur: 2.41,
};

export const AGENT_SLOTS = 10;

export const AGENTS: Agent[] = [
  { id: "ag-01", name: "Infra Payer", role: "Hosting & edge", status: "live", monthlyCapK: 6, spentK: 4.2, vendors: ["cloudflare", "vercel", "aws"] },
  { id: "ag-02", name: "Model Router", role: "LLM & RPC usage", status: "live", monthlyCapK: 16, spentK: 15.3, vendors: ["anthropic", "alchemy", "thirdweb"] },
  { id: "ag-03", name: "Growth Buyer", role: "Paid social", status: "live", monthlyCapK: 12, spentK: 9.4, vendors: ["x"] },
  { id: "ag-04", name: "GPU Renter", role: "Training jobs", status: "paused", monthlyCapK: 12, spentK: 9.7, vendors: ["nvidia"] },
];

export const ALLOCATION_K: { category: Category; value: number }[] = [
  { category: "AI / LLM", value: 12.4 },
  { category: "CPU / GPU", value: 9.8 },
  { category: "Ads", value: 7.1 },
  { category: "Marketing agents", value: 4.6 },
  { category: "API requests", value: 2.9 },
  { category: "Infra", value: 1.8 },
];

export const PAID_TODAY: PaidBill[] = [
  { vendor: "x", label: "X Ads", category: "Ads", agent: "Growth Buyer", amount: 480, time: "16:42", tx: "kaspa:qr7f…9x2d" },
  { vendor: "aws", label: "AWS", category: "CPU / GPU", agent: "Infra Payer", amount: 356, time: "15:10", tx: "kaspa:qz3a…k81c" },
  { vendor: "cloudflare", label: "Cloudflare", category: "Infra", agent: "Infra Payer", amount: 312, time: "13:55", tx: "kaspa:qp9e…02mf" },
  { vendor: "vercel", label: "Vercel", category: "Infra", agent: "Infra Payer", amount: 240, time: "12:08", tx: "kaspa:qq1d…7hvt" },
  { vendor: "alchemy", label: "Alchemy", category: "API requests", agent: "Model Router", amount: 199, time: "10:31", tx: "kaspa:qrm4…tt5w" },
  { vendor: "anthropic", label: "Anthropic", category: "AI / LLM", agent: "Model Router", amount: 152, time: "09:17", tx: "kaspa:qx8n…3qzs" },
  { vendor: "thirdweb", label: "thirdweb", category: "API requests", agent: "Model Router", amount: 99, time: "08:02", tx: "kaspa:qz0c…a6yr" },
];

/** Visualizer: treasury that funds every mandate UTXO. */
export const TREASURY = { kas: 412_600, address: "kaspa:qyp4…t0fz", mandates: 4 };

/** Mandate UTXO per agent (each agent spends only from its own covenant-locked output). */
export const MANDATE_UTXO: Record<string, string> = {
  "ag-01": "kaspa:qzm8…41ua",
  "ag-02": "kaspa:qr2v…c9le",
  "ag-03": "kaspa:qp6k…h3xd",
  "ag-04": "kaspa:qq0s…m7rn",
};

/** Agent → vendor spend this month, K EUR. Sums per agent match AGENTS[].spentK. */
export const FLOWS: { agent: string; vendor: VendorKey; valueK: number }[] = [
  { agent: "ag-01", vendor: "cloudflare", valueK: 1.4 },
  { agent: "ag-01", vendor: "vercel", valueK: 1.1 },
  { agent: "ag-01", vendor: "aws", valueK: 1.7 },
  { agent: "ag-02", vendor: "anthropic", valueK: 9.6 },
  { agent: "ag-02", vendor: "alchemy", valueK: 3.2 },
  { agent: "ag-02", vendor: "thirdweb", valueK: 2.5 },
  { agent: "ag-03", vendor: "x", valueK: 9.4 },
  { agent: "ag-04", vendor: "nvidia", valueK: 7.9 },
  { agent: "ag-04", vendor: "aws", valueK: 1.8 },
];

export const VENDOR_LABEL: Record<VendorKey, string> = {
  cloudflare: "Cloudflare",
  vercel: "Vercel",
  aws: "AWS",
  anthropic: "Anthropic",
  alchemy: "Alchemy",
  thirdweb: "thirdweb",
  x: "X Ads",
  nvidia: "NVIDIA",
};

/** Payments settled per hour, last 24h (oldest first; last = current hour, 16:00). */
export const HOURLY_PAYMENTS = [1, 0, 0, 1, 0, 0, 1, 2, 3, 4, 3, 5, 4, 3, 6, 5, 4, 2, 3, 2, 4, 5, 3, 2];

export const fmtK =(k: number) => `€${k.toFixed(1)}K`;
export const fmtEur = (n: number) => `€${n.toLocaleString("en-US")}`;
