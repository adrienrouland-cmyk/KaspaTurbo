import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { quote, FEE } from "./quote.ts";
import { Ledger, sompi } from "./ledger.ts";
import { bindSession } from "./session.ts";

const [session, url, limit] = process.argv.slice(2);
if (!session || !url || !limit)
  throw Error("Usage: node src/approval.ts SESSION_FILE URL LIMIT_SOMPI");
if (existsSync(session)) throw Error("Session file already exists.");
const q = await quote(url);
if (!q.payable) throw Error("Merchant quote incompatible with the SDK.");
const budget = sompi(limit);
const nonce = randomBytes(24).toString("hex");
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const format = (n: bigint) =>
  (Number(n) / 100_000_000).toLocaleString("en-US", {
    maximumFractionDigits: 8,
  });
const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Approve mission · KaspaTurbo</title>
<style>body{font:18px system-ui;max-width:40em;margin:8vh auto;padding:1.4em;background:#f7fcfa;color:#15372e}h1{font-size:1.8em}dt{margin-top:1em;font-weight:bold}dd{margin:.3em 0;overflow-wrap:anywhere}button{background:#145b46;color:white;border:0;border-radius:6px;padding:1em;font:inherit}</style>
<h1>Approve mission on TN10</h1><dl><dt>Maximum budget including fees</dt><dd>${format(BigInt(budget))} TKAS</dd>
<dt>Permitted service</dt><dd>${escape(q.url)}</dd><dt>Merchant address</dt><dd>${escape(q.payTo)}</dd>
<dt>Quoted price</dt><dd>${format(BigInt(q.amount))} TKAS + ${format(FEE)} TKAS network fee</dd></dl>
<form method="post"><button>Approve this budget</button></form></html>`;
let origin = "";
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
  );
  if ("http://" + req.headers.host !== origin || req.url !== "/" + nonce) {
    res.writeHead(404).end();
    return;
  }
  if (req.method === "GET") {
    res
      .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
      .end(page);
    return;
  }
  if (req.method !== "POST" || req.headers.origin !== origin) {
    res.writeHead(403).end();
    return;
  }
  const ledger = new Ledger();
  try {
    ledger.atomic(() =>
      bindSession(resolve(session), ledger.approve(q.url, q.payTo, limit)),
    );
    res
      .writeHead(200, { "Content-Type": "text/plain; charset=utf-8" })
      .end("Mission approved. Return to your chat.");
    server.close();
  } catch {
    res.writeHead(409).end("Session could not be created.");
  } finally {
    ledger.db.close();
  }
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Local address unavailable.");
  origin = "http://127.0.0.1:" + address.port;
  console.log(
    "Open this private page to review the mandate : " + origin + "/" + nonce,
  );
});
