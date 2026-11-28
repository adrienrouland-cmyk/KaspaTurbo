import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { connectWalletMcp } from "../src/mcp.ts";
import { Ledger } from "../src/ledger.ts";
import { bindSession } from "../src/session.ts";
import { purchase } from "../src/purchase.ts";

if (!process.argv[2])
  throw Error("Pass the path to an installed KaspaConnector checkout.");
const { start } = await import(
  pathToFileURL(resolve(process.argv[2], "server.ts")).href
);
const dir = mkdtempSync(join(tmpdir(), "kaspaturbo-simulation-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
const state = (process.env.KASPATURBO_STATE = join(dir, "ledger"));
const pass = (process.env.KASPATURBO_PASSWORD_FILE = join(dir, "password"));
const store = (process.env.KASPATURBO_WALLET = join(dir, "wallet"));
writeFileSync(pass, randomBytes(32).toString("hex"), { mode: 0o600 });
const payer = execFileSync(
  fileURLToPath(
    new URL("../wallet/target/debug/kaspaturbo-wallet", import.meta.url),
  ),
  ["create", store, pass],
  { encoding: "utf8" },
).trim();
const app = await start({
  mode: "simulation",
  folder: join(dir, "merchant"),
  port: 0,
});
const initial = await (await fetch(app.origin + "/api/state")).json();
const response = await fetch(app.origin + "/api/routes", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    name: "Acquisition report",
    upstream: initial.example,
    price: "0.20",
    payTo: initial.exampleAddress,
  }),
});
if (!response.ok) throw Error("Cannot configure simulated merchant.");
const route = await response.json();
app.chain.fund(payer);
const ledger = new Ledger(state);
const session = join(dir, "mission.session");
bindSession(session, ledger.approve(route.url, route.payTo, "1000000000"));
const chain = {
  async coins(address: string) {
    return app.chain
      .getUtxosForAddress(address)
      .map(
        (c: {
          outpoint: { txid: string; index: number };
          amount: string;
          scriptPublicKey: string;
        }) => ({ ...c.outpoint, amount: c.amount, script: c.scriptPublicKey }),
      );
  },
  transaction: async (id: string) => app.chain.getTransaction(id),
};
const mcp = await connectWalletMcp(
  session,
  (mission, id, quoteId) => purchase(mission, id, quoteId, chain),
  "simulation",
);
mcp.server.onclose = () => {
  ledger.db.close();
  void app.close();
};
