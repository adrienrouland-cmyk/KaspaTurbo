import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { REST } from "../src/quote.ts";

const [action, planName, txid, index] = process.argv.slice(2);
if (!["prepare", "submit", "recover"].includes(action) || !planName)
  throw Error(
    "Usage: node demo/covenant-tn10.ts prepare PLAN TXID INDEX | submit PLAN | recover PLAN",
  );
const planPath = resolve(planName);
const wallet =
  process.env.KASPATURBO_WALLET ??
  join(homedir(), "Library/Application Support/KaspaTurbo/tn10");
const pass =
  process.env.KASPATURBO_PASSWORD_FILE ??
  join(homedir(), ".config/kaspaturbo/tn10.password");
type Step = { id: string; transaction: Record<string, unknown> };
type Plan = {
  network: string;
  returnAddress: string;
  covenantId: string;
  genesis: Step;
  denied: Step;
  allowed: Step;
  reclaim: Step;
  reclaimGenesis: Step;
};

async function observed(id: string) {
  const res = await fetch(
    REST + "/transactions/" + id + "?outputs=true&inputs=true",
    { signal: AbortSignal.timeout(10000), cache: "no-store" },
  );
  if (res.status === 404) return false;
  if (!res.ok) throw Error("TN10 indexer HTTP " + res.status);
  const data = await res.json();
  return data.transaction_id === id && data.is_accepted === true;
}
async function submit(step: Step) {
  return fetch(REST + "/transactions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ transaction: step.transaction, allowOrphan: false }),
    signal: AbortSignal.timeout(20000),
  });
}
async function accept(name: string, step: Step) {
  if (!(await observed(step.id))) {
    const res = await submit(step);
    const body = await res.json();
    if (
      body.transactionId !== step.id &&
      !/already|duplicate/i.test(String(body.error))
    )
      throw Error(
        name +
          " HTTP " +
          res.status +
          ": " +
          String(body.error ?? "unexpected transaction ID"),
      );
    for (let poll = 0; poll < 40; poll++) {
      if (await observed(step.id)) break;
      await delay(1000);
    }
    if (!(await observed(step.id)))
      throw Error(
        name + " awaiting indexer " + step.id + ". Resume the same plan.",
      );
  }
  console.log(name + " accepted " + step.id);
}
const signer = resolve("wallet/target/debug/kaspaturbo-wallet");
const owner = execFileSync(signer, ["address", wallet, pass], {
  encoding: "utf8",
}).trim();
if (action === "prepare") {
  if (
    existsSync(planPath) ||
    !/^[a-f0-9]{64}$/.test(txid) ||
    !/^\d+$/.test(index)
  )
    throw Error("Use a new plan file and an explicit owner funding outpoint.");
  const rows = await (
    await fetch(REST + "/addresses/" + owner + "/utxos")
  ).json();
  const coin = rows.find(
    (c: any) =>
      c.outpoint.transactionId === txid &&
      c.outpoint.index === Number(index) &&
      !c.utxoEntry.isCoinbase &&
      !c.utxoEntry.covenantId,
  );
  if (!coin) throw Error("Funding outpoint unavailable.");
  const amount = Number(coin.utxoEntry.amount);
  if (!Number.isSafeInteger(amount) || amount < 326000000)
    throw Error("Invalid coin for this rehearsal.");
  const bin =
    process.env.KASPATURBO_COVENANT_BIN ??
    resolve("covenant/target/debug/kaspaturbo-covenant");
  const bytes = execFileSync(bin, ["prepare", wallet, pass], {
    input: JSON.stringify({ txid, index: Number(index), amount }),
    maxBuffer: 1024 * 1024,
  });
  const plan: Plan = JSON.parse(bytes.toString());
  if (plan.returnAddress !== owner || !plan.reclaimGenesis || !plan.reclaim)
    throw Error("Recovery paths missing.");
  writeFileSync(planPath, bytes, { mode: 0o600, flag: "wx" });
  console.log(
    "Prepared three-TKAS covenant and both owner recovery transactions. No submission.",
  );
} else {
  const plan: Plan = JSON.parse(readFileSync(planPath, "utf8"));
  if (plan.network !== "kaspa:testnet-10" || plan.returnAddress !== owner)
    throw Error("Different funding wallet or network.");
  if (action === "recover") {
    if (!(await observed(plan.genesis.id)))
      throw Error("Genesis not accepted.");
    await accept(
      "owner recovery",
      (await observed(plan.allowed.id)) ? plan.reclaim : plan.reclaimGenesis,
    );
  } else {
    await accept("genesis", plan.genesis);
    if (!(await observed(plan.allowed.id))) {
      const denied = await submit(plan.denied);
      const body = await denied.json();
      if (
        denied.ok ||
        !/script ran, but verification failed/i.test(String(body.error))
      )
        throw Error(
          "Forbidden spend did not get a script rejection: " +
            String(body.error),
        );
      console.log("Forbidden spend rejected by TN10: " + String(body.error));
    }
    await accept("restricted spend", plan.allowed);
    await accept("owner recovery", plan.reclaim);
  }
}
