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
