import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function sompi(raw: string) {
  if (typeof raw !== "string" || !/^[1-9][0-9]{0,14}$/.test(raw)) throw Error("Expected a positive integer in sompis.");
  return Number(raw);
}

export class Ledger {
  db: DatabaseSync;
  constructor(folder = process.env.KASPATURBO_STATE ?? join(homedir(), ".local/state/kaspaturbo")) {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    if (statSync(folder).mode & 0o077) throw Error("Ledger directory must be private (0700).");
    this.db = new DatabaseSync(join(folder, "wallet.sqlite"));
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS missions(
        id TEXT PRIMARY KEY, parent TEXT REFERENCES missions(id), url TEXT NOT NULL, payTo TEXT NOT NULL,
        available INTEGER NOT NULL CHECK(available>=0), closed INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS orders(
        mission TEXT REFERENCES missions(id), id TEXT, quoteId TEXT NOT NULL, amount INTEGER NOT NULL,
        fee INTEGER NOT NULL, coin TEXT UNIQUE, proof TEXT, txid TEXT, result TEXT,
        paid INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(mission,id));`);
  }
  atomic<T>(action: () => T) {
    if (this.db.isTransaction) return action();
    this.db.exec("BEGIN IMMEDIATE");
    try { const value = action(); this.db.exec("COMMIT"); return value; }
    catch (err) { this.db.exec("ROLLBACK"); throw err; }
  }
  approve(url: string, payTo: string, limit: string) {
    const id = randomUUID();
    this.db.prepare("INSERT INTO missions(id,url,payTo,available) VALUES(?,?,?,?)").run(id,url,payTo,sompi(limit));
    return id;
  }
  mission(id: string) {
    const row = this.db.prepare("SELECT * FROM missions WHERE id=?").get(id);
    if (!row) throw Error("Unknown mission.");
    return row as {id:string; parent:string|null; url:string; payTo:string; available:number; closed:number};
  }
  status(id: string) {
    const m = this.mission(id);
    const totals = this.db.prepare(`SELECT COALESCE(SUM(CASE WHEN paid=0 THEN amount+fee END),0) reserved,
      COALESCE(SUM(CASE WHEN paid=1 THEN amount+fee END),0) spent FROM orders WHERE mission=?`).get(id)!;
    return { url:m.url, payTo:m.payTo, closed:!!m.closed, available:String(m.available),
      reserved:String(totals.reserved), spent:String(totals.spent) };
  }
  order(mission:string, id:string) {
    return this.db.prepare("SELECT * FROM orders WHERE mission=? AND id=?").get(mission,id) as
      { id:string; quoteId:string; coin:string; amount:number; fee:number; proof:string|null; txid:string|null; result:string|null; paid:number } | undefined;
  }
  reserve(mission:string, id:string, offer:{id:string;url:string;payTo:string;amount:string;fee:string}, coin:string) {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw Error("Invalid purchase ID.");
    return this.atomic(() => {
      const m = this.mission(mission);
      if (m.url !== offer.url || m.payTo !== offer.payTo) throw Error("Merchant or resource outside mandate.");
      const existing = this.order(mission,id);
      if (existing) {
        if (existing.quoteId !== offer.id) throw Error("Purchase ID already bound to a different quote.");
        return existing;
      }
      const amount = sompi(offer.amount), fee = sompi(offer.fee);
      if (m.closed || m.available < amount + fee) throw Error("Budget insufficient or mission closed.");
      this.db.prepare("UPDATE missions SET available=available-? WHERE id=?").run(amount+fee,mission);
      this.db.prepare("INSERT INTO orders(mission,id,quoteId,amount,fee,coin) VALUES(?,?,?,?,?,?)")
        .run(mission,id,offer.id,amount,fee,coin);
      return this.order(mission,id)!;
    });
  }
}

