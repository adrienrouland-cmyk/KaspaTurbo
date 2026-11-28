import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { encodePaymentRequiredHeader } from "@kaspa-x402/core";
import { Ledger } from "../src/ledger.ts";
import { readSession } from "../src/session.ts";
import { NETWORK } from "../src/quote.ts";

test("local approval requires a same-origin POST", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "turbo-approval-")),
    path = join(folder, "session");
  const merchant = createServer((_, res) => {
    const header = encodePaymentRequiredHeader({
      x402Version: 2,
      resource: { url },
      accepts: [
        {
          scheme: "exact",
          network: NETWORK,
          payTo:
            "kaspatest:qr50gmc7t3jp33gg68aj63s9av54yc7w9kyjpwqdjhva9tt8j0a7wz2h6cnll",
          amount: "20000000",
          asset: "KAS",
          maxTimeoutSeconds: 60,
          extra: {
            binding: "kaspa-exact-v2",
            profile: "standard-native",
            paymentFlow: "upfront",
            finality: "accepted",
            transactionEncoding: "kaspa-sdk-safe-json-v2.0.0",
            payToScriptPublicKey: "000020" + "55".repeat(32) + "ac",
          },
        },
      ],
    });
    res.writeHead(402, { "payment-required": header }).end();
  });
  merchant.listen(0, "127.0.0.1");
  await once(merchant, "listening");
  const url =
    "http://127.0.0.1:" + (merchant.address() as AddressInfo).port + "/report";
  const proc = spawn(
    process.execPath,
    ["src/approval.ts", path, url, "300000000"],
    { env: { ...process.env, KASPATURBO_STATE: folder } },
  );
  t.after(() => {
    proc.kill();
    merchant.close();
    rmSync(folder, { recursive: true });
  });
  const lines = createInterface({ input: proc.stdout });
  const [line] = await once(lines, "line", {
    signal: AbortSignal.timeout(30000),
  });
  const local = String(line).match(/http:\/\/\S+$/)![0];
  const html = await (await fetch(local)).text();
  assert.ok(html.includes("3 TKAS") && html.includes(url));
  assert.equal(
    (
      await fetch(local, {
        method: "POST",
        headers: { origin: "https://untrusted.example" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await fetch(local, {
        method: "POST",
        headers: { origin: new URL(local).origin },
      })
    ).status,
    200,
  );
  const ledger = new Ledger(folder);
  assert.equal(ledger.status(readSession(path)).available, "300000000");
  ledger.db.close();
  lines.close();
});
