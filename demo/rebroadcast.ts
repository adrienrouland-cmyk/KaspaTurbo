import { REST } from "../src/quote.ts";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export async function rebroadcast(
  checkout: string,
  saved: {
    proof: string | null;
    txid: string | null;
    fee: number;
    amount: number;
  },
) {
  if (!saved.proof || !saved.txid) throw Error("Missing signed order.");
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
