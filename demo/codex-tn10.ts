import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Ledger } from "../src/ledger.ts";
import { bindSession, readSession } from "../src/session.ts";
import { runWalletAgent } from "../src/codex-run.ts";
import { tn10 } from "../src/purchase.ts";
import { marketingMerchant } from "./merchant.ts";

const [merchantPath, action, prompt, ...extra] = process.argv.slice(2);
if (!merchantPath || action !== "--run" || extra.length)
  throw Error(
    "Usage: node demo/codex-tn10.ts CONNECTOR_CHECKOUT --run [PROMPT] (one TN10 report purchase, 0.203 TKAS total)",
  );
const checkout = resolve(merchantPath);
const { app, offer, folder } = await marketingMerchant(checkout);
const ledger = new Ledger();
try {
  const sessionFile = join(folder, "codex-parent.session");
  if (!existsSync(sessionFile))
    ledger.atomic(() =>
      bindSession(
        sessionFile,
        ledger.approve(offer.url, offer.payTo, "1000000000"),
      ),
    );
  const root = readSession(sessionFile);
  const m = ledger.mission(root);
  assert.equal(m.url, offer.url);
  assert.equal(m.payTo, offer.payTo);
  const parent = await runWalletAgent(
    "manager",
    [
      fileURLToPath(new URL("./research-agent.ts", import.meta.url)),
      "parent",
      sessionFile,
      checkout,
    ],
    ["launch_researcher"],
    prompt ??
      "Prepare my marketing brief. Launch a separate Codex researcher with 3 TKAS using the manager MCP tool. Have the researcher buy the acquisition report once on TN10, and recommend the campaign to keep among those with at least 40 acquisitions. Return the figures, payment cost and receipt.",
  );
  const child = ledger.child(root, "research");
  const order = ledger.order(child, "acquisition-report");
  const receipt = order?.result && JSON.parse(order.result);
  assert.ok(
    parent.calls.includes("launch_researcher"),
    "Parent failed to launch researcher: " + parent.message,
  );
  assert.ok(parent.delegated?.researcher?.session);
  assert.notEqual(parent.session, parent.delegated.researcher.session);
  assert.ok(parent.delegated.researcher.calls.includes("purchase_report"));
  assert.equal(parent.delegated.txid, receipt?.txid);
  assert.equal(receipt?.status, "delivered");
  assert.equal(receipt.httpStatus, 200);
  assert.equal(ledger.status(root).spent, "0");
  assert.equal(ledger.status(child).spent, "20300000");
  assert.equal(ledger.status(child).available, "279700000");
  const tx = await tn10.transaction(receipt.txid);
  assert.equal(tx.transaction_id, receipt.txid);
  assert.equal(tx.is_accepted, true);
  const payment = tx.outputs.find((out: { index: number }) => out.index === 0);
  assert.equal(payment.script_public_key_address, offer.payTo);
  assert.equal(String(payment.amount), offer.amount);
  console.log(
    JSON.stringify(
      { parent, receipt, research: ledger.status(child) },
      null,
      2,
    ),
  );
} finally {
  ledger.db.close();
  await app.close();
}
