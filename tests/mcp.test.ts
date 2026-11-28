import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Ledger } from "../src/ledger.ts";
import { bindSession } from "../src/session.ts";

test("MCP client reads its bound session", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "turbo-mcp-")),
    path = join(folder, "session");
  const ledger = new Ledger(folder);
  bindSession(
    path,
    ledger.approve("https://merchant.example/report", "test", "300000000"),
  );
  const client = new Client({ name: "integration", version: "1.0" });
  t.after(async () => {
    await client.close();
    ledger.db.close();
    rmSync(folder, { recursive: true });
  });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve("src/mcp.ts"), path],
      env: { KASPATURBO_STATE: folder },
      stderr: "pipe",
    }),
  );
  const { tools } = await client.listTools();
  assert.ok(tools.some((tool) => tool.name === "purchase"));
  assert.ok(!tools.some((tool) => tool.name === "approve"));
  const result = await client.callTool({
    name: "wallet_status",
    arguments: {},
  });
  assert.equal(
    JSON.parse((result.content as { text: string }[])[0].text).available,
    "300000000",
  );
});

test("the marketing lead can only launch and the child can only access the research purchase", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "turbo-roles-"));
  const ledger = new Ledger(dir);
  const root = ledger.approve(
    "https://merchant.example/report",
    "test",
    "1000000000",
  );
  const child = ledger.delegate(root, "research", "300000000");
  t.after(() => {
    ledger.db.close();
    rmSync(dir, { recursive: true });
  });
  for (const [role, mission, allowed] of [
    ["parent", root, ["launch_researcher"]],
    ["child", child, ["purchase_report", "quote", "wallet_status"]],
  ] as const) {
    const session = join(dir, role);
    bindSession(session, mission);
    const client = new Client({ name: "roles-test", version: "1" });
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [resolve("demo/research-agent.ts"), role, session, dir],
          env: { KASPATURBO_STATE: dir },
          stderr: "pipe",
        }),
      );
      assert.deepEqual(
        (await client.listTools()).tools.map((tool) => tool.name).sort(),
        allowed,
      );
      if (role === "child") {
        const status = await client.callTool({
          name: "wallet_status",
          arguments: {},
        });
        const balance = JSON.parse(
          (status.content as { text: string }[])[0].text,
        );
        assert.equal(balance.availableSompi, "300000000");
        assert.equal(balance.allocatedSompi, balance.availableSompi);
      }
      const denied = await client.callTool({
        name: role === "parent" ? "purchase_report" : "launch_researcher",
        arguments: {},
      });
      assert.equal(denied.isError, true);
    } finally {
      await client.close();
    }
  }
});
