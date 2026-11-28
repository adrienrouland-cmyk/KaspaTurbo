import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  decodePaymentSignatureHeader,
  encodePaymentRequiredHeader,
  encodePaymentResponseHeader,
  paymentIdentifierExtension,
} from "@kaspa-x402/core";
import { exactV0TransactionId } from "@kaspa-x402/covenant";
import { purchase } from "../src/purchase.ts";
import { Ledger } from "../src/ledger.ts";
import { NETWORK, quote } from "../src/quote.ts";

test("temporary Rust wallet recovers a simulated purchase after a disconnect", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "turbo-purchase-"));
  t.after(() => rmSync(dir, { recursive: true }));
  process.env.KASPATURBO_STATE = dir;
  const pass = (process.env.KASPATURBO_PASSWORD_FILE = join(dir, "password"));
  const store = (process.env.KASPATURBO_WALLET = join(dir, "store"));
  writeFileSync(pass, randomBytes(32).toString("hex"), { mode: 0o600 });
  const rust = (...args: string[]) =>
    execFileSync("wallet/target/debug/kaspaturbo-wallet", args, {
      encoding: "utf8",
    }).trim();
  const payer = rust("create", store, pass),
    script = rust("script", payer);
  const payTo =
    "kaspatest:qr50gmc7t3jp33gg68aj63s9av54yc7w9kyjpwqdjhva9tt8j0a7wz2h6cnll";
  const url = "https://merchant.example/report",
    amount = "20000000";
  const header = encodePaymentRequiredHeader({
    x402Version: 2,
    resource: { url },
    accepts: [
      {
        scheme: "exact",
        asset: "KAS",
        amount,
        payTo,
        network: NETWORK,
        maxTimeoutSeconds: 60,
        extra: {
          profile: "standard-native",
          binding: "kaspa-exact-v2",
          paymentFlow: "upfront",
          finality: "accepted",
          transactionEncoding: "kaspa-sdk-safe-json-v2.0.0",
          payToScriptPublicKey: rust("script", payTo),
        },
      },
    ],
    extensions: {
      "payment-identifier": paymentIdentifierExtension({ required: true }),
    },
  });
  let proof = "",
    txid = "",
    visible = false;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const signed = new Headers(init.headers).get("payment-signature");
      if (!signed)
        return new Response(null, {
          status: 402,
          headers: { "payment-required": header },
        });
      if (proof) assert.equal(signed, proof);
      proof = signed;
      const { payload } = decodePaymentSignatureHeader(proof);
      const wire = JSON.parse(String(payload.transaction));
      assert.equal(wire.inputs[0].previousOutpoint.index, 3);
      const reference = {
        ...wire,
        inputs: wire.inputs.map((i: any) => ({
          ...i,
          previousOutpoint: {
            txid: i.previousOutpoint.transactionId,
            index: i.previousOutpoint.index,
          },
        })),
        outputs: wire.outputs.map((o: any) => ({ ...o, amount: o.value })),
      };
      txid = exactV0TransactionId(reference);
      assert.equal(txid, wire.id);
      if (!visible) throw Error("connection lost");
      return Response.json(
        { campagne: "Recherche", acquisitions: 48 },
        {
          headers: {
            "payment-response": encodePaymentResponseHeader({
              success: true,
              transaction: txid,
              network: NETWORK,
              amount,
            }),
          },
        },
      );
    },
  );
  const chain = {
    coins: async () => [
      { txid: "aa".repeat(32), index: 3, amount: "100000000", script },
    ],
    transaction: async () => ({
      transaction_id: txid,
      is_accepted: visible,
      outputs: [{ index: 0, amount, script_public_key_address: payTo }],
    }),
  };
  const db = new Ledger(dir),
    m = db.approve(url, payTo, "30000000");
  t.after(() => db.db.close());
  const q = await quote(url);
  await assert.rejects(purchase(m, "brief", q.id, chain), /pending/);
  assert.equal(db.status(m).reserved, "20300000");
  visible = true;
  const result = await purchase(m, "brief", q.id, chain);
  assert.equal(result.status, "delivered");
  assert.equal(result.txid, txid);
  assert.deepEqual(result, await purchase(m, "brief", q.id, chain));
  assert.equal(db.status(m).spent, "20300000");
});

test("a failed quote alone cannot release a signed payment reservation", async (t) => {
  const { reconcileConflict } = await import("../src/purchase.ts");
  const folder = mkdtempSync(join(tmpdir(), "turbo-conflict-")),
    ledger = new Ledger(folder);
  t.after(() => {
    ledger.db.close();
    rmSync(folder, { recursive: true });
  });
  const root = ledger.approve("url", "merchant", "100");
  const old = "a".repeat(64),
    winner = "b".repeat(64),
    input = "c".repeat(64);
  ledger.reserve(
    root,
    "buy",
    { id: "q", url: "url", payTo: "merchant", amount: "40", fee: "2" },
    input + ":2",
  );
  ledger.db.prepare("UPDATE orders SET txid=? WHERE mission=?").run(old, root);
  let index = 3;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      transaction_id: winner,
      is_accepted: true,
      inputs: [
        { previous_outpoint_hash: input, previous_outpoint_index: index },
      ],
    }),
  );
  await assert.rejects(
    reconcileConflict(ledger, root, "buy", winner),
    /No accepted conflicting/,
  );
  assert.equal(ledger.status(root).available, "58");
  index = 2;
  await reconcileConflict(ledger, root, "buy", winner);
  await reconcileConflict(ledger, root, "buy", winner);
  assert.equal(ledger.status(root).available, "100");
  assert.equal(ledger.status(root).reserved, "0");
});
