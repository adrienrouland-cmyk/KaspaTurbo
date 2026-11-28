import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { quote } from "../src/quote.ts";

export async function marketingMerchant(checkout: string) {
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
    return { app, offer, folder, merchant };
  } catch (e) {
    await app.close();
    throw e;
  }
}
