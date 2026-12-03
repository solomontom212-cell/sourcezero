import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { sha256, sourceFingerprint, signReceipt, verifyReceipt, PurchaseGate, type Receipt } from '../src/provenance/core.ts';
const a = generateKeyPairSync('ed25519'), b = generateKeyPairSync('ed25519');
const now = 1000;
const base: Receipt = {taskId:'task-1',buyerId:'buyer',providerId:'a',sourceUrl:'https://example.org/data#section',contentHash:sha256('data'),price:'5',nonce:'1',expiresAt:2000};
const gate = (budget=20n) => new PurchaseGate('buyer','task-1',budget,new Map([['a',a.publicKey],['b',b.publicKey]]));
test('canonical source fingerprints',()=>{
  assert.equal(sourceFingerprint(base.sourceUrl,base.contentHash),sourceFingerprint('https://EXAMPLE.org:443/data',base.contentHash));
  assert.notEqual(sourceFingerprint(base.sourceUrl,base.contentHash),sourceFingerprint(base.sourceUrl,sha256('new version')));
});
test('signature authenticates receipt and rejects tampering and expiration',()=>{
  const s=signReceipt(base,a.privateKey);
  assert.equal(verifyReceipt(s,a.publicKey,now),true);
  assert.equal(verifyReceipt(s,b.publicKey,now),false);
  assert.equal(verifyReceipt({...s,receipt:{...base,price:'6'}},a.publicKey,now),false);
  assert.equal(verifyReceipt(s,a.publicKey,2000),false);
});
test('duplicate across providers is rejected without spending',()=>{
  const g=gate();
  assert.equal(g.accept(signReceipt(base,a.privateKey),now),'accepted');
  assert.equal(g.accept(signReceipt({...base,providerId:'b'},b.privateKey),now),'duplicate-source');
  assert.equal(g.balance,15n);
  assert.equal(g.accept(signReceipt({...base,providerId:'b',sourceUrl:'https://example.org/other'},b.privateKey),now),'accepted');
  assert.equal(g.balance,10n);
});
test('replay, wrong buyer, wrong task, and over-budget',()=>{
  const g=gate(6n), s=signReceipt(base,a.privateKey);
  assert.equal(g.accept(s,now),'accepted');
  assert.equal(g.accept(s,now),'replay');
  assert.equal(g.accept(signReceipt({...base,buyerId:'other'},a.privateKey),now),'wrong-scope');
  assert.equal(g.accept(signReceipt({...base,taskId:'other'},a.privateKey),now),'wrong-scope');
  assert.equal(g.accept(signReceipt({...base,nonce:'2',sourceUrl:'https://example.org/new'},a.privateKey),now),'over-budget');
  assert.equal(g.balance,1n);
});
test('unknown and impersonated providers fail closed',()=>{
  const g=gate();
  assert.equal(g.accept(signReceipt({...base,providerId:'unknown'},a.privateKey),now),'invalid-receipt');
  assert.equal(g.accept(signReceipt(base,b.privateKey),now),'invalid-receipt');
  assert.equal(g.balance,20n);
});
test('reject invalid price, URL and hash',()=>{
  assert.throws(()=>signReceipt({...base,price:'-5'},a.privateKey));
  assert.throws(()=>sourceFingerprint('file:///secret',base.contentHash));
  assert.throws(()=>sourceFingerprint(base.sourceUrl,'wrong'));
});
