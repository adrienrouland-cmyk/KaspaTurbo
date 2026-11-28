import test from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ledger } from "../src/ledger.ts";

test("separate connections share reservations and replay IDs", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "kaspa-budget-"));
  const a = new Ledger(folder),
    b = new Ledger(folder);
  t.after(() => {
    a.db.close();
    b.db.close();
    rmSync(folder, { recursive: true });
  });
  const m = a.approve("url", "merchant", "10");
  const q = {
    id: "quote",
    url: "url",
    payTo: "merchant",
    amount: "6",
    fee: "1",
  };
  a.reserve(m, "first", q, "coin");
  assert.equal(b.reserve(m, "first", q, "other").coin, "coin");
  assert.throws(() => b.reserve(m, "second", q, "other"), /Budget/);
  assert.throws(
    () => b.reserve(m, "first", { ...q, id: "new" }, "coin"),
    /different quote/,
  );
  assert.throws(
    () => b.reserve(m, "third", { ...q, payTo: "other" }, "other"),
    /outside mandate/,
  );
  assert.equal(b.status(m).available, "3");
});

test("delegate 3 of 10, spend 1.20, reject 2, reclaim 1.80 exactly once", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "kaspa-child-")),
    db = new Ledger(folder);
  t.after(() => {
    db.db.close();
    rmSync(folder, { recursive: true });
  });
  const root = db.approve("url", "merchant", "1000000000");
  const child = db.delegate(root, "research", "300000000");
  assert.equal(db.delegate(root, "research", "300000000"), child);
  assert.equal(db.status(root).available, "700000000");
  assert.throws(() => db.delegate(child, "grandchild", "1"));
  assert.throws(() => db.child(child, "research"));
  const q = {
    id: "q",
    url: "url",
    payTo: "merchant",
    amount: "119000000",
    fee: "1000000",
  };
  db.reserve(child, "first", q, "utxo-1");
  assert.throws(
    () => db.reserve(child, "second", { ...q, amount: "199000000" }, "utxo-2"),
    /Budget/,
  );
  db.closeMission(child);
  assert.equal(db.status(root).available, "700000000");
  db.db.prepare("UPDATE orders SET paid=1 WHERE mission=?").run(child);
  db.closeMission(child);
  db.closeMission(child);
  assert.equal(db.status(root).available, "880000000");
  assert.equal(db.status(child).available, "0");
  assert.equal(db.status(child).spent, "120000000");
});

test("two buyer processes racing for the same cap reserve at most one purchase", async (t) => {
  const { spawn } = await import("node:child_process");

  const folder = mkdtempSync(join(tmpdir(), "kaspa-race-")),
    db = new Ledger(folder);
  t.after(() => {
    db.db.close();
    rmSync(folder, { recursive: true });
  });
  const mission = db.approve("url", "merchant", "10");
  const module = new URL("../src/ledger.ts", import.meta.url).href;
  const source = `import {Ledger} from ${JSON.stringify(module)};
    const [folder,mission,id]=process.argv.slice(1);
    const db=new Ledger(folder);
    process.send("ready");
    process.once("message",()=>{
      try {db.reserve(mission,id,{id:"q",url:"url",payTo:"merchant",amount:"6",fee:"1"},id);}
      catch (err) {process.exitCode=err.message.includes("Budget") ? 7:9;}
      db.db.close();process.disconnect();
    });`;
  const kids = ["a", "b"].map((id) =>
    spawn(
      process.execPath,
      ["--input-type=module", "-e", source, folder, mission, id],
      { stdio: ["ignore", "ignore", "ignore", "ipc"] },
    ),
  );
  const ends = kids.map((child) => once(child, "exit"));
  await Promise.all(kids.map((child) => once(child, "message")));
  for (const child of kids) child.send("reserve");
  assert.deepEqual(
    (await Promise.all(ends)).map(([code]) => code).sort(),
    [0, 7],
  );
  assert.equal(db.status(mission).reserved, "7");
});
