import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DirectModeClient,
  MemoryChannelStore,
  type DirectModeClientOptions,
} from "@kaspa-x402/client";
import { calculateKaspaStorageMass } from "@kaspa-x402/covenant";
import {
  encodePaymentSignatureHeader,
  decodePaymentResponseHeader,
} from "@kaspa-x402/core";
import { FEE, NETWORK, quote, REST } from "./quote.ts";
import { Ledger } from "./ledger.ts";

const binary = fileURLToPath(
  new URL("../wallet/target/debug/kaspaturbo-wallet", import.meta.url),
);
const walletArgs = () => [
  process.env.KASPATURBO_WALLET ??
    join(homedir(), "Library/Application Support/KaspaTurbo/tn10"),
  process.env.KASPATURBO_PASSWORD_FILE ??
    join(homedir(), ".config/kaspaturbo/tn10.password"),
];
function native(args: string[], input?: string) {
  return execFileSync(binary, args, {
    input,
    encoding: "utf8",
    timeout: 30000,
  }).trim();
}
type Coin = { txid: string; index: number; amount: string; script: string };
async function network(path: string) {
  const resp = await fetch(REST + path, {
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!resp.ok)
    throw Error("TN10 indexer unavailable (HTTP " + resp.status + ").");
  return resp.json();
}
export const tn10 = {
  async coins(address: string): Promise<Coin[]> {
    const entries = await network("/addresses/" + address + "/utxos");
    return entries
      .filter(
        (e: any) =>
          !e.utxoEntry.covenantId &&
          !e.utxoEntry.covenant_id &&
          !e.utxoEntry.isCoinbase &&
          Number(e.utxoEntry.scriptPublicKey.version ?? 0) === 0 &&
          (typeof e.utxoEntry.amount === "string" ||
            Number.isSafeInteger(e.utxoEntry.amount)),
      )
      .map((e: any) => ({
        txid: e.outpoint.transactionId,
        index: e.outpoint.index,
        amount: String(e.utxoEntry.amount),
        script:
          "0000" +
          e.utxoEntry.scriptPublicKey.scriptPublicKey.replace(/^0000/, ""),
      }));
  },
  transaction: (id: string) => network("/transactions/" + id + "?outputs=true"),
};

async function sign(
  offer: Awaited<ReturnType<typeof quote>>,
  coin: Coin,
  address: string,
  identifier: string,
) {
  const toScript = (addr: string) => native(["script", addr]);
  const change = BigInt(coin.amount) - BigInt(offer.amount) - FEE;
  const mass = calculateKaspaStorageMass({
    inputs: [{ amount: coin.amount, scriptPublicKey: coin.script }],
    outputs: [
      { amount: offer.amount, scriptPublicKey: toScript(offer.payTo) },
      { amount: String(change), scriptPublicKey: coin.script },
    ],
  });
  const unsupported = async (): Promise<never> => {
    throw Error("Only TN10 exact payments are supported.");
  };
  const fundingProvider: DirectModeClientOptions["fundingProvider"] = {
    networkId: NETWORK,
    sourceKind: "hot-wallet",
    getPublicIdentity: async () => ({
      address,
      publicKey: coin.script.slice(6, -2),
    }),
    prepareEscrowDeposit: unsupported,
    prepareEscrowTopUp: unsupported,
    sendTransaction: unsupported,
    finalizeExactPaymentAttempt: async () => {},
    async payExactTransaction(req) {
      if (
        req.network !== NETWORK ||
        req.profile !== "standard-native" ||
        req.amount !== offer.amount ||
        req.payTo !== offer.payTo ||
        req.payToScriptPublicKey !== toScript(offer.payTo)
      )
        throw Error("Transaction outside mandate.");
      const intent = {
        payTo: req.payTo,
        amount: req.amount,
        fee: offer.fee,
        coinAmount: coin.amount,
        previousTx: coin.txid,
        previousIndex: coin.index,
        storageMass: Number(mass),
        requestHash: req.requestHash,
        paymentRequirementsHash: req.paymentRequirementsHash,
        paymentIdentifier: req.paymentIdentifier,
        expiresAt: req.authorizationExpiresAt,
      };
      const signed = JSON.parse(
        native(["sign-exact", ...walletArgs()], JSON.stringify(intent)),
      );
      const wire = JSON.parse(signed.transaction);
      const [recipient, remainder] = wire.outputs;
      if (
        wire.inputs.length !== 1 ||
        wire.outputs.length !== 2 ||
        wire.inputs[0].previousOutpoint.transactionId !== coin.txid ||
        wire.inputs[0].previousOutpoint.index !== coin.index ||
        recipient.value !== offer.amount ||
        recipient.scriptPublicKey !== req.payToScriptPublicKey ||
        remainder.value !== String(change) ||
        remainder.scriptPublicKey !== coin.script
      )
        throw Error("Signed outputs do not match the reserved amount and fee.");
      return signed;
    },
  };
  const client = new DirectModeClient({
    confirmationThreshold: 30,
    store: new MemoryChannelStore(),
    addressCodec: { scriptPublicKeyForAddress: toScript },
    fundingProvider,
    fundingPolicy: {
      requiredSource: "hot-wallet",
      allowedOrigins: [new URL(offer.url).origin],
      allowedExactProfiles: ["standard-native"],
      allowedPayTo: [offer.payTo],
      maximumExactAmountSompi: offer.amount,
    },
  });
  const signed = await client.createPayment(offer.header, {
    url: offer.url,
    method: "GET",
    paymentIdentifier: identifier,
  });
  if (!signed.transactionId) throw Error("Missing transaction ID.");
  return {
    proof: encodePaymentSignatureHeader(signed.paymentPayload),
    txid: signed.transactionId,
  };
}

// Each purchase owns its SQLite connection. Network I/O happens outside write
// transactions. Only the committed artifact may leave the process.
export async function purchase(
  mission: string,
  id: string,
  quoteId: string,
  chain = tn10,
) {
  const ledger = new Ledger();
  try {
    const m = ledger.mission(mission);
    let order = ledger.order(mission, id);
    if (!order) {
      const offer = await quote(m.url);
      if (chain === tn10 && offer.merchantMode === "simulation")
        throw Error("Simulation merchant cannot use the live wallet.");
      if (!offer.payable || offer.id !== quoteId || offer.payTo !== m.payTo)
        throw Error("Quote changed or incompatible.");
      if (m.closed || BigInt(m.available) < BigInt(offer.amount) + FEE)
        throw Error("Budget insufficient or mission closed.");
      const address = native(["address", ...walletArgs()]);
      const script = native(["script", address]);
      const coins = await chain.coins(address);
      ledger.db.exec("BEGIN IMMEDIATE");
      try {
        order = ledger.order(mission, id);
        if (!order) {
          const coin = coins.find(
            (c) =>
              c.script === script &&
              BigInt(c.amount) >= BigInt(offer.amount) + FEE + 25_000_000n &&
              !ledger.db
                .prepare("SELECT 1 FROM orders WHERE coin=?")
                .get(c.txid + ":" + c.index),
          );
          if (!coin)
            throw Error("No available output covers price, fee and change.");
          ledger.reserve(mission, id, offer, coin.txid + ":" + coin.index);
          const { proof, txid } = await sign(
            offer,
            coin,
            address,
            mission + "-" + id,
          );
          ledger.db
            .prepare(
              "UPDATE orders SET proof=?,txid=? WHERE mission=? AND id=?",
            )
            .run(proof, txid, mission, id);
          order = ledger.order(mission, id)!;
        }
        ledger.db.exec("COMMIT");
      } catch (error) {
        ledger.db.exec("ROLLBACK");
        throw error;
      }
    }
    if (order.quoteId !== quoteId)
      throw Error("Purchase ID belongs to another quote.");
    if (order.result) return JSON.parse(order.result);
    if (!order.proof || !order.txid)
      throw Error("Payment proof requires reconciliation.");
    // A merchant may have broadcast even when presentation times out.
    let delivery: { body: string; type: string } | undefined;
    let httpStatus: number | undefined;
    let merchantError = "";
    try {
      const response = await fetch(m.url, {
        headers: { "payment-signature": order.proof, connection: "close" },
        redirect: "error",
        signal: AbortSignal.timeout(30000),
      });
      httpStatus = response.status;
      if (!response.ok) {
        const error = await response
          .clone()
          .json()
          .catch(() => null);
        if (
          typeof error?.error === "string" &&
          /^[a-zA-Z0-9_ -]{1,100}$/.test(error.error)
        )
          merchantError = error.error;
      }
      const raw = response.headers.get("payment-response");
      const receipt = raw && decodePaymentResponseHeader(raw);
      if (
        response.ok &&
        receipt &&
        receipt.success &&
        receipt.network === NETWORK &&
        receipt.transaction === order.txid &&
        receipt.amount === String(order.amount)
      )
        delivery = {
          body: await response.text(),
          type: response.headers.get("content-type") ?? "text/plain",
        };
    } catch {
      /* Reconcile even when the HTTP response was lost. */
    }
    const tx = await chain.transaction(order.txid).catch(() => null);
    if (!tx)
      throw Error(
        "Settlement unconfirmed for " +
          order.txid +
          " (merchant HTTP " +
          (httpStatus ?? "unknown") +
          " " +
          merchantError +
          "). Retry the same purchase ID.",
      );
    const output = tx?.outputs?.find((o: { index: number }) => o.index === 0);
    if (
      tx?.transaction_id !== order.txid ||
      tx?.is_accepted !== true ||
      output?.script_public_key_address !== m.payTo ||
      String(output?.amount) !== String(order.amount)
    )
      throw Error("Settlement pending. Retry the same purchase " + id + ".");
    const result = {
      network: NETWORK,
      id,
      txid: order.txid,
      output: 0,
      price: String(order.amount),
      fee: String(order.fee),
      httpStatus,
      status: delivery ? "delivered" : "paid-awaiting-delivery",
      delivery,
    };
    ledger.atomic(() => {
      ledger.db
        .prepare(
          "UPDATE orders SET paid=1,result=COALESCE(result,?) WHERE mission=? AND id=?",
        )
        .run(delivery ? JSON.stringify(result) : null, mission, id);
      if (ledger.mission(mission).closed) ledger.closeMission(mission);
    });
    return result;
  } finally {
    ledger.db.close();
  }
}

// Release a signed reservation only after an accepted *different* transaction
// consumed its exact input. An HTTP failure or an expired quote is insufficient.
export async function reconcileConflict(
  ledger: Ledger,
  mission: string,
  id: string,
  winner: string,
) {
  if (!/^[0-9a-f]{64}$/.test(winner))
    throw Error("Expected a TN10 transaction ID.");
  const order = ledger.order(mission, id);
  if (!order || order.txid === winner || order.paid)
    throw Error("No conflicting unpaid reservation.");
  const tx = await network("/transactions/" + winner + "?inputs=true");
  if (
    tx.transaction_id !== winner ||
    tx.is_accepted !== true ||
    !tx.inputs?.some(
      (i: any) =>
        i.previous_outpoint_hash + ":" + i.previous_outpoint_index ===
        order.coin,
    )
  )
    throw Error("No accepted conflicting spend of the reserved input.");
  return ledger.atomic(() => {
    const prior = ledger.order(mission, id)!;
    if (prior.result) return JSON.parse(prior.result);
    if (prior.paid) throw Error("Order already settled.");
    const receipt = {
      status: "not-settled",
      id,
      txid: prior.txid,
      conflictingTransaction: winner,
    };
    ledger.db
      .prepare("INSERT INTO conflicts VALUES(?,?,?)")
      .run(mission, id, winner);
    ledger.db
      .prepare("UPDATE orders SET result=? WHERE mission=? AND id=?")
      .run(JSON.stringify(receipt), mission, id);
    ledger.db
      .prepare("UPDATE missions SET available=available+? WHERE id=?")
      .run(prior.amount + prior.fee, mission);
    if (ledger.mission(mission).closed) ledger.closeMission(mission);
    return receipt;
  });
}
