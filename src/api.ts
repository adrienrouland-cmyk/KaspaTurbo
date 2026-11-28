// Local HTTP API for the owner dashboard (frontend/). It binds to the loopback
// interface and wraps the same Rust wallet and SQLite journal as the CLI.
// Monetary fields are decimal strings in sompis; dashboard-only policy fields
// (per-bill cap, approval threshold, renewal, EUR figures) are stored as the
// owner typed them and are NOT enforced by the wallet. See API_CONTRACTS.md.
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Ledger, sompi } from "./ledger.ts";
import { balance, NETWORK, quote as readQuote } from "./quote.ts";
import { bindChildSession, bindSession } from "./session.ts";

export type MasterWallet = {
  label: string;
  address: string;
  network: string;
  balanceSompi: string | null; // null when the TN10 indexer is unreachable
  balanceKas: number;
};

type Policy = {
  monthlyCapEur?: number;
  perBillCapEur?: number;
  approvalAboveEur?: number;
  vendors?: string[];
  renewal?: string;
  fundingKas?: number;
};

export type WalletPort = {
  status(): Promise<MasterWallet | null>;
  create(): Promise<MasterWallet>;
};
type QuoteFn = (url: string) => Promise<{
  url: string;
  payTo: string;
  amount: string;
  fee: string;
  payable: boolean;
}>;

const KAS = 100_000_000;
const MAX_BODY = 32_768;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/* ───────────── Rust wallet (same paths and env vars as purchase.ts) ───────────── */

const binary = fileURLToPath(
  new URL("../wallet/target/debug/kaspaturbo-wallet", import.meta.url),
);
const walletDir = () =>
  process.env.KASPATURBO_WALLET ??
  join(homedir(), "Library/Application Support/KaspaTurbo/tn10");
const passwordFile = () =>
  process.env.KASPATURBO_PASSWORD_FILE ??
  join(homedir(), ".config/kaspaturbo/tn10.password");

function native(args: string[]) {
  if (!existsSync(binary))
    throw new HttpError(
      503,
      "Rust wallet not built. Run: cargo build --locked --manifest-path wallet/Cargo.toml",
    );
  return execFileSync(binary, args, {
    encoding: "utf8",
    timeout: 60_000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

async function describe(address: string): Promise<MasterWallet> {
  let balanceSompi: string | null = null;
  try {
    balanceSompi = (await balance(address)).balanceSompi;
  } catch {
    // Offline or indexer outage: report the address without inventing a balance.
  }
  return {
    label: "Account 1",
    address,
    network: NETWORK,
    balanceSompi,
    balanceKas: balanceSompi ? Number(balanceSompi) / KAS : 0,
  };
}

export const rustWallet: WalletPort = {
  async status() {
    if (!existsSync(walletDir())) return null;
    return describe(native(["address", walletDir(), passwordFile()]));
  },
  async create() {
    const dir = walletDir(),
      pass = passwordFile();
    if (existsSync(dir)) throw new HttpError(409, "Master wallet already exists.");
    mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
    mkdirSync(dirname(pass), { recursive: true, mode: 0o700 });
    // Same as the documented setup: a random unlock file, never overwritten.
    if (!existsSync(pass))
      writeFileSync(pass, randomBytes(32).toString("hex"), {
        flag: "wx",
        mode: 0o600,
      });
    return describe(native(["create", dir, pass]));
  },
};

/* ───────────── HTTP plumbing ───────────── */

async function readJson(req: IncomingMessage) {
  if (!String(req.headers["content-type"] ?? "").startsWith("application/json"))
    throw new HttpError(415, "Expected application/json.");
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, "Request too large.");
    chunks.push(chunk);
  }
  try {
    return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

function budgetSompi(raw: unknown) {
  const value = typeof raw === "number" ? String(Math.round(raw)) : raw;
  try {
    return String(sompi(value as string));
  } catch {
    throw new HttpError(422, "budgetSompi must be a positive integer string.");
  }
}

function slug(name: string) {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (!s) throw new HttpError(422, "Give the agent a name.");
  return s;
}

/* ───────────── API ───────────── */

export function createApi({
  ledger = new Ledger(),
  wallet = rustWallet,
  quote = readQuote as QuoteFn,
  origins = (
    process.env.KASPATURBO_UI_ORIGIN ??
    "http://localhost:3100,http://127.0.0.1:3100"
  ).split(","),
  sessions = join(
    process.env.KASPATURBO_STATE ?? join(homedir(), ".local/state/kaspaturbo"),
    "sessions",
  ),
  eurPerKas = Number(process.env.KASPATURBO_EUR_PER_KAS ?? "0.088"),
}: {
  ledger?: Ledger;
  wallet?: WalletPort;
  quote?: QuoteFn;
  origins?: string[];
  sessions?: string;
  eurPerKas?: number;
} = {}) {
  ledger.db.exec(`CREATE TABLE IF NOT EXISTS agent_profiles(
    mission TEXT PRIMARY KEY REFERENCES missions(id), name TEXT NOT NULL, role TEXT NOT NULL,
    category TEXT NOT NULL, template TEXT NOT NULL, instructions TEXT, policy TEXT NOT NULL,
    budget INTEGER NOT NULL, session TEXT, created TEXT NOT NULL)`);
  mkdirSync(sessions, { recursive: true, mode: 0o700 });

  type Row = {
    id: string;
    parent: string | null;
    url: string;
    payTo: string;
    name: string | null;
    role: string | null;
    category: string | null;
    template: string | null;
    instructions: string | null;
    policy: string | null;
    budget: number | null;
    session: string | null;
    childName: string | null;
  };
  const rows = () =>
    ledger.db
      .prepare(
        `SELECT m.id, m.parent, m.url, m.payTo, p.name, p.role, p.category, p.template, p.instructions,
        p.policy, p.budget, p.session, d.name AS childName
       FROM missions m LEFT JOIN agent_profiles p ON p.mission=m.id LEFT JOIN delegations d ON d.child=m.id
       ORDER BY p.created IS NULL, p.created, m.rowid`,
      )
      .all() as Row[];

  function record(r: Row, address: string | null) {
    const s = ledger.status(r.id);
    const policy: Policy = r.policy ? JSON.parse(r.policy) : {};
    const spent = Number(s.spent);
    return {
      id: r.id,
      parentId: r.parent ?? undefined,
      name: r.name ?? r.childName ?? "Mission " + r.id.slice(0, 8),
      role: r.role ?? (r.parent ? "Delegated budget" : "Approved from the CLI"),
      category: r.category ?? "API requests",
      template: r.template ?? "cli",
      status: s.closed ? "closed" : s.paused ? "paused" : "live",
      // Child agents share the owner's encrypted wallet (ARCHITECTURE.md).
      walletAddress: address ?? "",
      mandateUtxo: "",
      mission: r.id,
      resource: r.url,
      payTo: r.payTo,
      sessionFile: r.session ?? undefined,
      budgetSompi: r.budget != null ? String(r.budget) : undefined,
      availableSompi: s.available,
      reservedSompi: s.reserved,
      spentSompi: s.spent,
      mandate: {
        monthlyCapEur: policy.monthlyCapEur ?? 0,
        perBillCapEur: policy.perBillCapEur ?? 0,
        approvalAboveEur: policy.approvalAboveEur ?? 0,
        vendors: policy.vendors ?? [],
        renewal: policy.renewal ?? "one-off",
        fundingKas: r.budget != null ? r.budget / KAS : 0,
      },
      spentEur: Math.round((spent / KAS) * eurPerKas * 100) / 100,
      enforced: ["budget including fees", "merchant", "resource"],
    };
  }

  async function address() {
    try {
      return (await wallet.status())?.address ?? null;
    } catch {
      return null;
    }
  }
  async function one(id: string) {
    const r = rows().find((x) => x.id === id);
    if (!r) throw new HttpError(404, "Unknown agent.");
    return record(r, await address());
  }

  function saveProfile(
    id: string,
    body: Record<string, unknown>,
    budget: string,
    session: string,
  ) {
    const m = (body.mandate ?? {}) as Policy;
    const policy: Policy = {
      monthlyCapEur: Number(m.monthlyCapEur) || 0,
      perBillCapEur: Number(m.perBillCapEur) || 0,
      approvalAboveEur: Number(m.approvalAboveEur) || 0,
      vendors: Array.isArray(m.vendors)
        ? m.vendors.filter((v) => typeof v === "string").slice(0, 20).map((v) => v.slice(0, 80))
        : [],
      renewal: text(m.renewal, 16) || "one-off",
    };
    ledger.db
      .prepare(
        "INSERT INTO agent_profiles VALUES(?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        id,
        text(body.name, 64),
        text(body.role, 120) || "Custom agent",
        text(body.category, 40) || "API requests",
        text(body.template, 40) || "custom",
        text(body.instructions, 2000) || null,
        JSON.stringify(policy),
        Number(budget),
        session,
        new Date().toISOString(),
      );
  }

  async function deploy(body: Record<string, unknown>) {
    const name = text(body.name, 64);
    if (!name) throw new HttpError(422, "Give the agent a name.");
    const resource = text(body.resource, 2000);
    if (!resource) throw new HttpError(422, "Give the paid x402 resource URL.");
    const budget = budgetSompi((body.mandate as Record<string, unknown>)?.budgetSompi);
    let q;
    try {
      q = await quote(resource);
    } catch (e) {
      throw new HttpError(422, "Quote failed: " + (e as Error).message);
    }
    if (!q.payable)
      throw new HttpError(422, "Merchant quote is incompatible with the x402 SDK.");
    if (BigInt(budget) < BigInt(q.amount) + BigInt(q.fee))
      throw new HttpError(
        422,
        `Budget below one purchase: price ${q.amount} + fee ${q.fee} sompis.`,
      );
    const id = ledger.atomic(() => {
      const mission = ledger.approve(q.url, q.payTo, budget);
      const file = join(sessions, mission + ".session");
      bindSession(file, mission); // lets an MCP client act for this agent (src/mcp.ts)
      saveProfile(mission, body, budget, file);
      return mission;
    });
    return one(id);
  }

  async function delegate(parentId: string, body: Record<string, unknown>) {
    const parent = rows().find((r) => r.id === parentId);
    if (!parent) throw new HttpError(404, "Unknown agent.");
    if (parent.parent) throw new HttpError(422, "Only a root agent can delegate.");
    const name = text(body.name, 64);
    const budget = budgetSompi((body.mandate as Record<string, unknown>)?.budgetSompi);
    const childName = slug(name);
    const id = ledger.atomic(() => {
      const child = ledger.delegate(parentId, childName, budget);
      let file: string | null = null;
      if (parent.session) {
        bindChildSession(parent.session, childName, child);
        file = parent.session + ".children/" + childName + ".session";
      }
      if (!ledger.db.prepare("SELECT 1 FROM agent_profiles WHERE mission=?").get(child))
        saveProfile(child, body, budget, file ?? "");
      return child;
    });
    return one(id);
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = req.method ?? "GET";
    const send = (status: number, body: unknown) =>
      res
        .writeHead(status, { "Content-Type": "application/json; charset=utf-8" })
        .end(JSON.stringify(body));

    if (method === "GET" && path === "/health")
      return send(200, { ok: true, network: NETWORK });
    if (method === "GET" && path === "/wallets/master") {
      const w = await wallet.status();
      return w ? send(200, w) : send(404, { error: "No master wallet yet." });
    }
    if (method === "POST" && path === "/wallets/master") {
      await readJson(req);
      return send(201, await wallet.create());
    }
    if (method === "GET" && path === "/agents") {
      const a = await address();
      return send(200, rows().map((r) => record(r, a)));
    }
    if (method === "POST" && path === "/agents")
      return send(201, await deploy(await readJson(req)));
    const m = path.match(/^\/agents\/([0-9a-f-]{36})(?:\/(sub-agents|pause|resume))?$/);
    if (m) {
      const [, id, action] = m;
      if (method === "GET" && !action) return send(200, await one(id));
      if (method === "POST" && action === "sub-agents")
        return send(201, await delegate(id, await readJson(req)));
      if (method === "POST" && (action === "pause" || action === "resume")) {
        await readJson(req);
        try {
          ledger.setPaused(id, action === "pause");
        } catch {
          throw new HttpError(404, "Unknown agent.");
        }
        return send(200, await one(id));
      }
    }
    send(404, { error: "Not found." });
  }

  return createServer((req, res) => {
    const origin = req.headers.origin;
    const allowed = !!origin && origins.includes(origin);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Vary", "Origin");
    // DNS-rebinding guard: only answer to loopback host names.
    const host = String(req.headers.host ?? "");
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) {
      res.writeHead(421).end();
      return;
    }
    if (origin && !allowed) {
      res.writeHead(403).end();
      return;
    }
    if (allowed) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(allowed ? 204 : 403).end();
      return;
    }
    // State changes only from the dashboard's own origin (browsers always send it on POST).
    if (req.method !== "GET" && !allowed) {
      res.writeHead(403, { "Content-Type": "application/json" }).end(
        JSON.stringify({ error: "Origin not allowed." }),
      );
      return;
    }
    route(req, res).catch((e: unknown) => {
      const status =
        e instanceof HttpError
          ? e.status
          : /Insufficient|already|Invalid|Only|closed|positive integer/i.test(String((e as Error)?.message))
            ? 422
            : 500;
      const message =
        status === 500 ? "Wallet error. Check the API logs." : (e as Error).message;
      if (status === 500) console.error(e);
      if (!res.headersSent)
        res
          .writeHead(status, { "Content-Type": "application/json; charset=utf-8" })
          .end(JSON.stringify({ error: message }));
    });
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.KASPATURBO_API_PORT ?? "8787");
  createApi().listen(port, "127.0.0.1", () =>
    console.log(`KaspaTurbo API on http://127.0.0.1:${port} (${NETWORK})`),
  );
}
