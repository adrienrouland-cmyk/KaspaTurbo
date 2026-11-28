import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function sompi(raw: string) {
  if (typeof raw !== "string" || !/^[1-9][0-9]{0,14}$/.test(raw))
    throw Error("Expected a positive integer in sompis.");
  return Number(raw);
}

export class Ledger {
  db: DatabaseSync;
  constructor(
    folder = process.env.KASPATURBO_STATE ??
      join(homedir(), ".local/state/kaspaturbo"),
  ) {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    if (statSync(folder).mode & 0o077)
      throw Error("Ledger directory must be private (0700).");
    this.db = new DatabaseSync(join(folder, "wallet.sqlite"));
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS missions(
        id TEXT PRIMARY KEY, parent TEXT REFERENCES missions(id), url TEXT NOT NULL, payTo TEXT NOT NULL,
        available INTEGER NOT NULL CHECK(available>=0), closed INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS orders(
        mission TEXT REFERENCES missions(id), id TEXT, quoteId TEXT NOT NULL, amount INTEGER NOT NULL,
        fee INTEGER NOT NULL, coin TEXT UNIQUE, proof TEXT, txid TEXT, result TEXT,
        paid INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(mission,id));
      CREATE TABLE IF NOT EXISTS delegations(
        parent TEXT REFERENCES missions(id), name TEXT, child TEXT UNIQUE REFERENCES missions(id),
        allocation INTEGER NOT NULL, PRIMARY KEY(parent,name));
      CREATE TABLE IF NOT EXISTS conflicts(mission TEXT, id TEXT, winner TEXT NOT NULL,
        PRIMARY KEY(mission,id), FOREIGN KEY(mission,id) REFERENCES orders(mission,id));`);
    // Added for the dashboard's pause control. Older journals gain the column on open.
    const columns = this.db.prepare("PRAGMA table_info(missions)").all();
    if (!columns.some((c) => c.name === "paused"))
      this.db.exec(
        "ALTER TABLE missions ADD COLUMN paused INTEGER NOT NULL DEFAULT 0",
      );
  }
  /** Pausing blocks new reservations for the mission and its children; it is reversible, unlike closing. */
  setPaused(id: string, paused: boolean) {
    return this.atomic(() => {
      this.mission(id);
      this.db
        .prepare("UPDATE missions SET paused=? WHERE id=?")
        .run(paused ? 1 : 0, id);
      return this.status(id);
    });
  }
  paused(id: string) {
    const m = this.mission(id);
    return !!m.paused || (!!m.parent && !!this.mission(m.parent).paused);
  }
  atomic<T>(action: () => T) {
    if (this.db.isTransaction) return action();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = action();
      this.db.exec("COMMIT");
      return value;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }
  approve(url: string, payTo: string, limit: string) {
    const id = randomUUID();
    this.db
      .prepare("INSERT INTO missions(id,url,payTo,available) VALUES(?,?,?,?)")
      .run(id, url, payTo, sompi(limit));
    return id;
  }
  delegate(parent: string, name: string, limit: string) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) throw Error("Invalid child name.");
    const allocation = sompi(limit);
    return this.atomic(() => {
      const m = this.mission(parent);
      if (m.parent || m.closed)
        throw Error("Only an open root mission can delegate.");
      const prior = this.db
        .prepare(
          "SELECT child,allocation FROM delegations WHERE parent=? AND name=?",
        )
        .get(parent, name);
      if (prior) {
        if (prior.allocation !== allocation)
          throw Error("Child already has a different allocation.");
        return String(prior.child);
      }
      if (allocation > m.available) throw Error("Insufficient parent budget.");
      const child = this.approve(m.url, m.payTo, limit);
      this.db
        .prepare("UPDATE missions SET parent=? WHERE id=?")
        .run(parent, child);
      this.db
        .prepare("UPDATE missions SET available=available-? WHERE id=?")
        .run(allocation, parent);
      this.db
        .prepare("INSERT INTO delegations VALUES(?,?,?,?)")
        .run(parent, name, child, allocation);
      return child;
    });
  }
  child(parent: string, name: string) {
    const row = this.db
      .prepare("SELECT child FROM delegations WHERE parent=? AND name=?")
      .get(parent, name);
    if (!row) throw Error("Unknown child of this mission.");
    return String(row.child);
  }
  closeMission(id: string) {
    return this.atomic(() => {
      this.db
        .prepare("UPDATE missions SET closed=1 WHERE id=? OR parent=?")
        .run(id, id);
      const children = this.db
        .prepare(
          "SELECT id,parent,available FROM missions WHERE parent IS NOT NULL AND (id=? OR parent=?)",
        )
        .all(id, id);
      for (const child of children) {
        const pending = this.db
          .prepare(
            "SELECT 1 FROM orders WHERE mission=? AND paid=0 AND NOT EXISTS(SELECT 1 FROM conflicts c WHERE c.mission=orders.mission AND c.id=orders.id)",
          )
          .get(child.id);
        if (pending) continue;
        this.db
          .prepare("UPDATE missions SET available=available+? WHERE id=?")
          .run(child.available, child.parent);
        this.db
          .prepare("UPDATE missions SET available=0 WHERE id=?")
          .run(child.id);
      }
      return this.status(id);
    });
  }
  mission(id: string) {
    const row = this.db.prepare("SELECT * FROM missions WHERE id=?").get(id);
    if (!row) throw Error("Unknown mission.");
    return row as {
      id: string;
      parent: string | null;
      url: string;
      payTo: string;
      available: number;
      closed: number;
      paused: number;
    };
  }
  status(id: string) {
    const m = this.mission(id);
    const totals = this.db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN paid=0 THEN amount+fee END),0) reserved,
      COALESCE(SUM(CASE WHEN paid=1 THEN amount+fee END),0) spent FROM orders WHERE mission=? AND NOT EXISTS(SELECT 1 FROM conflicts c WHERE c.mission=orders.mission AND c.id=orders.id)`,
      )
      .get(id)!;
    const children = this.db
      .prepare(
        "SELECT COALESCE(SUM(available),0) AS available FROM missions WHERE parent=?",
      )
      .get(id)!;
    const combined = this.db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN paid=1 THEN amount+fee END),0) spent,
      COALESCE(SUM(CASE WHEN paid=0 THEN amount+fee END),0) reserved FROM orders
      WHERE (mission=? OR mission IN (SELECT id FROM missions WHERE parent=?)) AND NOT EXISTS(SELECT 1 FROM conflicts c WHERE c.mission=orders.mission AND c.id=orders.id)`,
      )
      .get(id, id)!;
    return {
      url: m.url,
      payTo: m.payTo,
      closed: !!m.closed,
      paused: this.paused(id),
      available: String(m.available),
      childAvailable: String(children.available),
      totalSpent: String(combined.spent),
      totalReserved: String(combined.reserved),
      reserved: String(totals.reserved),
      spent: String(totals.spent),
    };
  }
  order(mission: string, id: string) {
    return this.db
      .prepare("SELECT * FROM orders WHERE mission=? AND id=?")
      .get(mission, id) as
      | {
          id: string;
          quoteId: string;
          coin: string;
          amount: number;
          fee: number;
          proof: string | null;
          txid: string | null;
          result: string | null;
          paid: number;
        }
      | undefined;
  }
  reserve(
    mission: string,
    id: string,
    offer: {
      id: string;
      url: string;
      payTo: string;
      amount: string;
      fee: string;
    },
    coin: string,
  ) {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw Error("Invalid purchase ID.");
    return this.atomic(() => {
      const m = this.mission(mission);
      if (m.url !== offer.url || m.payTo !== offer.payTo)
        throw Error("Merchant or resource outside mandate.");
      const existing = this.order(mission, id);
      if (existing) {
        if (existing.quoteId !== offer.id)
          throw Error("Purchase ID already bound to a different quote.");
        return existing;
      }
      const amount = sompi(offer.amount),
        fee = sompi(offer.fee);
      if (m.closed || m.available < amount + fee)
        throw Error("Budget insufficient or mission closed.");
      if (this.paused(mission)) throw Error("Mission paused by the owner.");
      this.db
        .prepare("UPDATE missions SET available=available-? WHERE id=?")
        .run(amount + fee, mission);
      this.db
        .prepare(
          "INSERT INTO orders(mission,id,quoteId,amount,fee,coin) VALUES(?,?,?,?,?,?)",
        )
        .run(mission, id, offer.id, amount, fee, coin);
      return this.order(mission, id)!;
    });
  }
}
