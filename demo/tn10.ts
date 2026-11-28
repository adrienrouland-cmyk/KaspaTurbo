import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { Ledger } from "../src/ledger.ts";
import { quote, REST } from "../src/quote.ts";
import { purchase, reconcileConflict } from "../src/purchase.ts";

const [checkout, flag, winner] = process.argv.slice(2);
if (!checkout || (flag && flag !== "--buy" && flag !== "--resume"))
  throw Error(
    "Usage: node demo/tn10.ts CONNECTOR_CHECKOUT [--buy [CONFLICTING_TXID] | --resume]",
  );
const { start } = await import(
  pathToFileURL(resolve(checkout, "server.ts")).href
);
const home = join(homedir(), "Library/Application Support/KaspaTurbo");
const folder = join(home, "tn10-rehearsal");
mkdirSync(folder, { recursive: true, mode: 0o700 });
const store = join(folder, "merchant");
const pass = join(homedir(), ".config/kaspaturbo/merchant-tn10.password");
mkdirSync(join(homedir(), ".config/kaspaturbo"), {
  recursive: true,
  mode: 0o700,
});
if (!existsSync(pass) && !existsSync(store))
  writeFileSync(pass, randomBytes(32).toString("hex"), {
    flag: "wx",
    mode: 0o600,
  });
const binary = fileURLToPath(
  new URL("../wallet/target/debug/kaspaturbo-wallet", import.meta.url),
);
const merchant = execFileSync(
  binary,
  [existsSync(store) ? "address" : "create", store, pass],
  { encoding: "utf8" },
).trim();
const app = await start({
  mode: "tn10",
  folder: join(folder, "service"),
  port: 4319,
});
const ledger = new Ledger();
try {
  const view = await (await fetch(app.origin + "/api/state")).json();
  let route = view.routes.find(
    (r: { name: string; payTo: string; amount: string }) =>
      r.name === "Marketing rehearsal" &&
      r.payTo === merchant &&
      r.amount === "20000000",
  );
  if (!route) {
    const response = await fetch(app.origin + "/api/routes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Marketing rehearsal",
        upstream: view.example,
        price: "0.20",
        payTo: merchant,
      }),
    });
    if (!response.ok) throw Error("Merchant configuration failed.");
    route = await response.json();
  }
  const offer = await quote(route.url);
  if (
    !offer.payable ||
    offer.payTo !== merchant ||
    offer.amount !== "20000000" ||
    offer.merchantMode !== "tn10"
  )
    throw Error("Unexpected merchant, amount, mode or profile.");
  if (!flag) {
    console.log(
      JSON.stringify({
        network: offer.network,
        url: offer.url,
        merchant,
        price: offer.amount,
        fee: offer.fee,
      }),
    );
  } else {
    const path = join(folder, "research-order.json");
    if (!existsSync(path)) {
      if (flag === "--resume") throw Error("No existing rehearsal to resume.");
      ledger.atomic(() => {
        const root = ledger.approve(offer.url, merchant, "1000000000");
        const mission = ledger.delegate(root, "research", "300000000");
        writeFileSync(path, JSON.stringify({ mission, quoteId: offer.id }), {
          flag: "wx",
          mode: 0o600,
        });
      });
    }
    const order = JSON.parse(readFileSync(path, "utf8"));
    if (winner)
      await reconcileConflict(
        ledger,
        order.mission,
        "marketing-rehearsal",
        winner,
      );
    const first = ledger.order(order.mission, "marketing-rehearsal");
    const newAttempt =
      first?.result && JSON.parse(first.result).status === "not-settled";
    const purchaseId = newAttempt
      ? "marketing-rehearsal-v2"
      : "marketing-rehearsal";
    const saved = ledger.order(order.mission, purchaseId);
    if (flag === "--resume" && !saved?.proof)
      throw Error("No signed purchase to resume.");
    if (flag === "--resume" && saved?.proof && !saved.result && !saved.paid) {
      // Operator recovery sends exactly the artifact already disclosed to this
      // demo merchant. It never asks the wallet to sign a replacement.
      const sdk = await import("@kaspa-x402/core");
      const payload = sdk.decodePaymentSignatureHeader(saved.proof).payload;
      const wire = JSON.parse(String(payload.transaction));
      if (
        wire.id !== saved.txid ||
        wire.inputs.length !== 1 ||
        wire.outputs.length !== 2 ||
        BigInt(wire.inputs[0].utxo.amount) -
          BigInt(wire.outputs[0].value) -
          BigInt(wire.outputs[1].value) !==
          BigInt(saved.fee) ||
        wire.outputs[0].value !== String(saved.amount)
      )
        throw Error("Journal artifact mismatch.");
      const { KaspaRestClient } = await import(
        pathToFileURL(resolve(checkout, "vendor/reference.mjs")).href
      );
      const chain = new KaspaRestClient(REST);
      await chain.health();
      if (!(await chain.getTransaction(saved.txid))?.is_accepted) {
        const txid = await chain.submitTransaction(payload.transaction);
        if (txid !== saved.txid) throw Error("Unexpected transaction ID.");
        await chain.waitForTransactionAccepted({ id: txid });
      }
    }
    const receipt = await purchase(
      order.mission,
      purchaseId,
      saved?.quoteId ?? offer.id,
    );
    console.log(JSON.stringify(receipt, null, 2));
  }
} finally {
  ledger.db.close();
  await app.close();
}
