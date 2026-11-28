import { createHash } from "node:crypto";
import { decodePaymentRequiredHeader } from "@kaspa-x402/core";

export const NETWORK = "kaspa:testnet-10";
export const REST = "https://api-tn10.kaspa.org";
export const FEE = 300_000n;
export const DEMO =
  "https://kaspa-402-summarize.kaspadev.workers.dev/exact?text=Beta%20feedback%3A%207%20of%2010%20teams%20asked%20for%20shared%20budgets%3B%202%20asked%20for%20more%20templates.";

export function endpoint(raw: string) {
  const url = new URL(raw);
  if (
    url.username ||
    url.password ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && url.hostname === "127.0.0.1")
    )
  )
    throw Error("Expected HTTPS or a local test merchant.");
  return url.href;
}

export async function quote(raw: string) {
  const url = endpoint(raw);
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  const header = response.headers.get("payment-required");
  if (response.status !== 402 || !header)
    throw Error("Missing HTTP 402 quote.");
  // Older merchants omit paymentFlow. Display their advertised price but keep
  // the original header and require the unmodified SDK schema before signing.
  let payable = true;
  let offer;
  try {
    offer = decodePaymentRequiredHeader(header);
  } catch {
    payable = false;
    offer = JSON.parse(Buffer.from(header, "base64").toString("utf8"));
  }
  if (offer?.x402Version !== 2 || !Array.isArray(offer.accepts))
    throw Error("Unknown x402 version.");
  const accepted = offer.accepts.find(
    (o: {
      network: string;
      scheme: string;
      asset: string;
      extra?: { profile: string };
    }) =>
      o.network === NETWORK &&
      o.scheme === "exact" &&
      o.asset === "KAS" &&
      o.extra?.profile === "standard-native",
  );
  if (
    offer.resource?.url !== url ||
    !accepted ||
    !/^kaspatest:[a-z0-9]+$/.test(accepted.payTo) ||
    !/^[1-9][0-9]{0,15}$/.test(accepted.amount)
  )
    throw Error("Incompatible resource or TN10 offer.");
  const merchantMode = response.headers.get("x-connecteur-mode");
  const id = createHash("sha256")
    .update(header)
    .update("|fee=" + FEE)
    .digest("hex");
  return {
    id,
    url,
    payTo: accepted.payTo,
    amount: accepted.amount,
    fee: String(FEE),
    network: NETWORK,
    payable,
    merchantMode,
    header,
  };
}

export async function balance(address: string) {
  if (!/^kaspatest:[a-z0-9]+$/.test(address))
    throw Error("Expected a testnet address.");
  const response = await fetch(REST + "/addresses/" + address + "/balance", {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("TN10 balance unavailable.");
  const row = await response.json();
  if (
    row.address !== address ||
    !Number.isSafeInteger(row.balance) ||
    row.balance < 0
  )
    throw Error("Invalid balance response.");
  return { address, network: NETWORK, balanceSompi: String(row.balance) };
}
