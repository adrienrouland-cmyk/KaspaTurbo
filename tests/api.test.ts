import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { createApi, type MasterWallet } from "../src/api.ts";
import { Ledger } from "../src/ledger.ts";

const UI = "http://localhost:3100";

async function setup(t: test.TestContext) {
  const folder = mkdtempSync(join(tmpdir(), "kaspa-api-"));
  const ledger = new Ledger(join(folder, "ledger"));
  let master: MasterWallet | null = null;
  const server = createApi({
    ledger,
    origins: [UI],
    sessions: join(folder, "sessions"),
    wallet: {
      status: async () => master,
      create: async () =>
        (master = { label: "Account 1", address: "kaspatest:qtest", network: "kaspa:testnet-10", balanceSompi: "0", balanceKas: 0 }),
    },
    quote: async (url) => ({ url, payTo: "kaspatest:merchant", amount: "20000000", fee: "300000", payable: !url.includes("old") }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  t.after(() => {
    server.close();
    ledger.db.close();
    rmSync(folder, { recursive: true });
  });
  const call = async (path: string, body?: unknown, origin = UI) => {
    const res = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { origin, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 403 ? null : await res.json() };
  };
  return { call, ledger, folder };
}

const agent = (over: Record<string, unknown> = {}) => ({
  name: "Model Router",
  role: "LLM usage",
  category: "AI / LLM",
  template: "Model Router",
  resource: "http://127.0.0.1:4310/r/report",
  mandate: { monthlyCapEur: 16000, perBillCapEur: 2000, approvalAboveEur: 1500, vendors: ["anthropic"], renewal: "monthly", budgetSompi: "1000000000" },
  ...over,
});

test("master wallet: 404 until created, then reported", async (t) => {
  const { call } = await setup(t);
  assert.equal((await call("/wallets/master")).status, 404);
  const created = await call("/wallets/master", {});
  assert.equal(created.status, 201);
  assert.equal((await call("/wallets/master")).body.address, "kaspatest:qtest");
});

test("deploy approves a mission with a private MCP session, delegate carves the budget", async (t) => {
  const { call, ledger } = await setup(t);
  const root = await call("/agents", agent());
  assert.equal(root.status, 201);
  assert.equal(root.body.budgetSompi, "1000000000");
  assert.equal(root.body.payTo, "kaspatest:merchant");
  assert.equal(statSync(root.body.sessionFile).mode & 0o777, 0o600);

  const child = await call(`/agents/${root.body.id}/sub-agents`, agent({ name: "Research", mandate: { budgetSompi: "300000000" } }));
  assert.equal(child.status, 201);
  assert.equal(child.body.parentId, root.body.id);
  assert.equal(ledger.status(root.body.id).available, "700000000");
  assert.ok(child.body.sessionFile.endsWith(".children/research.session"));

  const over = await call(`/agents/${root.body.id}/sub-agents`, agent({ name: "Too big", mandate: { budgetSompi: "800000000" } }));
  assert.equal(over.status, 422);
  assert.equal((await call("/agents")).body.length, 2);
});

test("refuses a budget below one purchase and an SDK-incompatible quote", async (t) => {
  const { call } = await setup(t);
  assert.equal((await call("/agents", agent({ mandate: { budgetSompi: "20000000" } }))).status, 422);
  assert.equal((await call("/agents", agent({ resource: "http://127.0.0.1:4310/old" }))).status, 422);
});

test("pause blocks new reservations until resumed", async (t) => {
  const { call, ledger } = await setup(t);
  const { body } = await call("/agents", agent());
  const q = { id: "q", url: body.resource, payTo: body.payTo, amount: "20000000", fee: "300000" };
  assert.equal((await call(`/agents/${body.id}/pause`, {})).body.status, "paused");
  assert.throws(() => ledger.reserve(body.id, "p1", q, "coin-1"), /paused/);
  assert.equal((await call(`/agents/${body.id}/resume`, {})).body.status, "live");
  assert.equal(ledger.reserve(body.id, "p1", q, "coin-1").id, "p1");
});

test("rejects other origins and non-JSON state changes", async (t) => {
  const { call } = await setup(t);
  assert.equal((await call("/agents", agent(), "https://evil.example")).status, 403);
  assert.equal((await call("/agents", undefined, "https://evil.example")).status, 403);
});
