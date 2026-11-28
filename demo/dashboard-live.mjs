import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { dirname, delimiter } from 'node:path';
import { readSession } from '../src/session.ts';
import { runWalletAgent } from '../src/codex-run.ts';
import { Ledger } from '../src/ledger.ts';
import { quote, REST } from '../src/quote.ts';
import { marketingMerchant } from './merchant.ts';

// The launcher's nested Codex process must also find the CLI when run from Terminal.
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const bundled = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
if (existsSync(bundled)) process.env.PATH = process.env.PATH + delimiter + dirname(bundled);
const api = 'http://127.0.0.1:8787';
const route = 'http://127.0.0.1:4319/r/00a01b12d0d1aa780a';
const merchant = 'kaspatest:qz4zltqwupf34j0se2qwfh2s8kkyax8ckdd0fwgu86dw27jc3t9pwqhm8vqjn';
const checkout = fileURLToPath(new URL('../../connecteur', import.meta.url));
let localMerchant;
async function reportQuote() {
  try {
    return await quote(route);
  } catch (err) {
    if (err.cause?.code !== 'ECONNREFUSED') throw err;
  }
  console.log('Démarrage du marchand x402 local sur le port 4319…');
  try {
    localMerchant = (await marketingMerchant(checkout)).app;
  } catch (err) {
    if (err.code !== 'EADDRINUSE') throw err;
  }
  return quote(route);
}
const format = n => (Number(n) / 1e8).toLocaleString('fr-FR', {maximumFractionDigits: 8});
async function json(url) {
  const res = await fetch(url, {signal: AbortSignal.timeout(20000)}).catch(err => {
    throw Error(url + ' · ' + (err.cause?.message ?? err.message));
  });
  if (!res.ok) throw Error('Lecture impossible (HTTP ' + res.status + ')');
  return res.json();
}
async function verify(txid, owner) {
  assert.match(txid, /^[a-f0-9]{64}$/);
  const url = REST + '/transactions/' + txid;
  const t = await json(url + '?inputs=true&outputs=true');
  assert.equal(t.is_accepted, true);
  assert.equal(t.transaction_id, txid);
  assert.equal(t.inputs.length, 1);
  assert.equal(t.outputs.length, 2);
  const input = t.inputs[0];
  const prev = await json(REST + '/transactions/' + input.previous_outpoint_hash + '?outputs=true');
  const coin = prev.outputs.find(o => Number(o.index) === Number(input.previous_outpoint_index));
  assert.equal(coin?.script_public_key_address, owner);
  const payment = t.outputs.find(o => Number(o.index) === 0);
  const change = t.outputs.find(o => Number(o.index) === 1);
  assert.equal(payment.script_public_key_address, merchant);
  assert.equal(change.script_public_key_address, owner);
  assert.equal(BigInt(payment.amount), 20000000n);
  const fee = BigInt(coin.amount) - BigInt(change.amount) - BigInt(payment.amount);
  assert.equal(fee, 300000n);
  console.log('TN10 accepté · entrée du wallet vérifiée · marchand 0,200 TKAS · frais 0,003 TKAS');
  console.log(url);
}
async function main() {
  const [mode = '--check', name, ...extra] = process.argv.slice(2);
  if (extra.length || !['--prepare','--check','--buy','--proof'].includes(mode) || (mode !== '--check' && !name)) throw Error('Usage : node demo-achat-live.mjs --prepare NOM | --check [NOM] | --buy NOM | --proof TXID');
  const wallet = await json(api + '/wallets/master');
  assert.equal(wallet.network, 'kaspa:testnet-10');
  assert.match(wallet.address, /^kaspatest:/);
  const link = REST + '/addresses/' + wallet.address + '/balance';
  const publicBalance = async () => {
    const b = await json(link);
    assert.equal(b.address, wallet.address);
    return BigInt(b.balance);
  };
  const before = await publicBalance();
  assert.ok(wallet.balanceSompi != null, 'Solde du dashboard indisponible.');
  console.log('Account 1 : ' + format(wallet.balanceSompi) + ' TKAS | indexeur TN10 : ' + format(before) + ' TKAS\n' + link);
  if (mode === '--proof') return verify(name, wallet.address);
  const q = await reportQuote().catch(err => {
    throw Error('Marchand x402 (' + route + ') · ' + (err.cause?.message ?? err.message));
  });
  assert.ok(q.payable && q.merchantMode === 'tn10' && q.payTo === merchant && q.amount === '20000000' && q.fee === '300000', 'Devis différent du rapport autorisé.');
  console.log('Rapport x402 disponible · 0,203 TKAS frais inclus');
  if (!name) return;
  const agents = await json(api + '/agents');
  const matches = agents.filter(a => a.name === name && a.sessionFile);
  let a = matches[0];
  if (!a && mode === '--prepare') {
    const result = await fetch(api + '/agents', {method:'POST',
      headers:{origin:'http://127.0.0.1:3100','content-type':'application/json'},
      body:JSON.stringify({name, role:'Marketing research manager', category:'Marketing agents', template:'custom',
        resource:route, mandate:{budgetSompi:'1000000000',renewal:'one-off'}})});
    if (!result.ok) throw Error('Création du mandat : ' + String((await result.json()).error ?? result.status));
    a = await result.json();
    console.log('Mandat créé via le dashboard : 10 TKAS autorisés. Aucun paiement.');
  } else if (matches.length !== 1) throw Error(matches.length ? 'Plusieurs mandats portent ce nom. Choisis un mandat unique.' :
    'Ce mandat est absent de l’API locale. Lance --prepare avec le même nom, ou utilise le nom exact affiché dans la flotte.');
  if (a.status === 'paused') throw Error(a.name + ' est en pause. Dans Launch & deploy → Your fleet, clique sur Paused pour reprendre.');
  if (a.status !== 'live') throw Error('Mandat fermé. Utilise un mandat ouvert.');
  assert.ok(a.resource === route && a.payTo === merchant, 'Ce mandat autorise un autre service ou marchand.');
  assert.equal(readSession(a.sessionFile), a.id);
  console.log('Mandat : ' + a.name + ' | disponible : ' + format(a.availableSompi) + ' TKAS');
  if (mode === '--check' || mode === '--prepare') return;
  const parent = !a.parentId;
  const ledger = new Ledger();
  try {
    const researcherId = () => parent ? ledger.child(a.id, 'research') : a.id;
    const known = parent ? ledger.db.prepare("SELECT child FROM delegations WHERE parent=? AND name='research'").get(a.id)?.child : a.id;
    if (!known) assert.ok(BigInt(a.availableSompi) >= 300000000n, 'Le manager doit disposer de 3 TKAS pour déléguer.');
    const prior = known && ledger.order(String(known),'acquisition-report');
    console.log(prior ? 'Reprise du même achat. Le reçu et le TXID sont réutilisés.' : 'Nouvel achat · débit attendu : 0,203 TKAS');
    const prompt = (parent ? 'Launch a separate researcher with 3 TKAS. Have it' : 'Use your research wallet to') + ' buy the approved acquisition report once. Which campaign reached at least 40 acquisitions? Give the figures, total cost and receipt.';
    console.log('\nCodex > ' + prompt + '\n');
    const agent = await runWalletAgent(parent ? 'manager' : 'research', [
      fileURLToPath(new URL('./research-agent.ts', import.meta.url)), parent ? 'parent' : 'child', a.sessionFile,
      checkout,
    ], parent ? ['launch_researcher'] : ['wallet_status','quote','purchase_report'], prompt);
    if (!agent.calls.includes(parent ? 'launch_researcher' : 'purchase_report')) throw Error('Codex : ' + agent.message + ' · Relance le même mandat pour reprendre le même achat.');
    if(parent) {
      assert.ok(agent.delegated?.researcher?.calls.includes('purchase_report'));
      assert.notEqual(agent.session, agent.delegated.researcher.session);
      console.log('Manager : ' + agent.calls.join(' → ') + '\nResearcher : ' + agent.delegated.researcher.calls.join(' → '));
    }
    const id = researcherId();
    const order = ledger.order(id, 'acquisition-report');
    const receipt = JSON.parse(order?.result ?? 'null');
    assert.ok(order?.paid && receipt?.httpStatus === 200 && receipt.status === 'delivered');
    await verify(receipt.txid, wallet.address);
    let after = await publicBalance();
    if (!prior) {
      for (let attempts = 0; after === before && attempts < 5; attempts++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        after = await publicBalance();
      }
      if (after === before) console.log('Transaction confirmée. Le solde indexé est encore inchangé : consulte le TXID avant toute nouvelle tentative.');
    }
    console.log('Account 1 : ' + format(before) + ' → ' + format(after) + ' TKAS\nDisponible du chercheur : ' + format(ledger.status(id).available) + ' TKAS\n' + agent.message);
  } finally { ledger.db.close(); }
}
main().finally(() => localMerchant?.close()).catch(err => { console.error(err.message); process.exitCode = 1; });
