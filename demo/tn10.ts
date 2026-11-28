import { existsSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ledger } from "../src/ledger.ts";
import { purchase, reconcileConflict } from "../src/purchase.ts";
import { marketingMerchant } from "./merchant.ts";
import { rebroadcast } from "./rebroadcast.ts";

const [checkout, flag, winner] = process.argv.slice(2);
if (!checkout || (flag && flag !== "--buy" && flag !== "--resume"))
  throw Error(
    "Usage: node demo/tn10.ts CONNECTOR_CHECKOUT [--buy [CONFLICTING_TXID] | --resume]",
  );
const { app, offer, folder, merchant } = await marketingMerchant(checkout);
const ledger = new Ledger();
try {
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
      await rebroadcast(checkout, saved);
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
