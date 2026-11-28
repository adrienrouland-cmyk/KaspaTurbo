import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

if (!process.argv[2])
  throw Error("Pass the path to an installed KaspaConnector checkout.");
const client = new Client({ name: "marketing-rehearsal", version: "1" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [
      fileURLToPath(new URL("./marketing.ts", import.meta.url)),
      resolve(process.argv[2]),
    ],
  }),
);
async function call(name: string, args: Record<string, string> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { text: string }[])[0].text;
  if (result.isError) throw Error(text);
  return JSON.parse(text);
}
try {
  await call("delegate_budget", { child: "research", limitSompi: "300000000" });
  assert.equal((await call("wallet_status")).available, "700000000");
  const q = await call("quote", { child: "research" });
  const request = { child: "research", purchaseId: "launch", quoteId: q.id };
  let receipt;
  try {
    receipt = await call("purchase", request);
  } catch (error) {
    if (!(error instanceof Error) || !/Settlement (unconfirmed|pending)/.test(error.message))
      throw error;
    receipt = await call("purchase", request);
  }
  if (receipt.status === "paid-awaiting-delivery")
    receipt = await call("purchase", request);
  assert.equal(receipt.mode, "simulation");
  assert.equal(receipt.status, "delivered", JSON.stringify(receipt));
  const campaigns = JSON.parse(receipt.delivery.body).campagnes;
  const eligible = campaigns.filter(
    (c: { acquisitions: number }) => c.acquisitions >= 40,
  );
  assert.ok(eligible.length);
  const same = await call("purchase_status", {
    child: "research",
    purchaseId: "launch",
  });
  assert.equal(receipt.txid, same.txid);
  const child = await call("wallet_status", { child: "research" });
  assert.equal(child.available, "279700000");
  await call("close_mission", { child: "research" });
  assert.equal((await call("wallet_status")).available, "979700000");
  console.log(
    JSON.stringify(
      {
        mode: receipt.mode,
        priceSompi: receipt.price,
        feeSompi: receipt.fee,
        simulatedTxid: receipt.txid,
        eligibleCampaigns: eligible,
        research: child,
        budget: await call("wallet_status"),
      },
      null,
      2,
    ),
  );
} finally {
  await client.close();
}
