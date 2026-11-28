import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ledger } from "../src/ledger.ts";

test("deux connexions partagent la réserve et l’identifiant de reprise", t => {
  const folder = mkdtempSync(join(tmpdir(),"kaspa-budget-"));
  const a = new Ledger(folder), b = new Ledger(folder);
  t.after(() => { a.db.close(); b.db.close(); rmSync(folder,{recursive:true}); });
  const m = a.approve("url","merchant","10");
  const q = {id:"quote",url:"url",payTo:"merchant",amount:"6",fee:"1"};
  a.reserve(m,"first",q,"coin");
  assert.equal(b.reserve(m,"first",q,"other").coin,"coin");
  assert.throws(() => b.reserve(m,"second",q,"other"),/Budget/);
  assert.throws(() => b.reserve(m,"first",{...q,id:"new"},"coin"),/autre devis/);
  assert.throws(() => b.reserve(m,"third",{...q,payTo:"other"},"other"),/hors mandat/);
  assert.equal(b.status(m).available,"3");
});

