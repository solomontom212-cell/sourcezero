import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { sha256, signReceipt, type Receipt } from '../src/provenance/core.ts';
import { prepareQuote, tinybarsToWeibars, taskHash } from '../src/settlement/quote.ts';
const keys = generateKeyPairSync('ed25519');
const binding = {providerId:'provider-a',publicKey:keys.publicKey,evmAddress:'0x1111111111111111111111111111111111111111'};
const scope = {buyerId:'buyer',taskId:'task-1'};
const receipt: Receipt = {...scope,providerId:binding.providerId,sourceUrl:'https://example.org/data',contentHash:sha256('data'),price:'100000',nonce:'one',expiresAt:10000};
const signed = signReceipt(receipt,keys.privateKey);
test('verified receipt binds source, task, provider and atomic price',()=>{
  const q=prepareQuote(signed,binding,scope,1000);
  assert.equal(q.taskId,taskHash(scope.taskId));
  assert.equal(q.amount,100000n);
  assert.equal(q.provider,binding.evmAddress);
  assert.equal(q.expiresAt,10n);
  assert.match(q.receiptHash,/^0x[0-9a-f]{64}$/);
});
test('reject wrong scope, tampering, incorrect provider and expiration',()=>{
  assert.throws(()=>prepareQuote(signed,binding,{...scope,taskId:'other'},1000));
  assert.throws(()=>prepareQuote({...signed,receipt:{...receipt,price:'99'}},binding,scope,1000));
  assert.throws(()=>prepareQuote(signed,{...binding,providerId:'other'},scope,1000));
  assert.throws(()=>prepareQuote(signed,binding,scope,10000));
});
test('same declared source across providers gives same source id but different receipt hash',()=>{
  const b=generateKeyPairSync('ed25519');
  const alternate={...binding,providerId:'provider-b',publicKey:b.publicKey,evmAddress:'0x2222222222222222222222222222222222222222'};
  const q=prepareQuote(signed,binding,scope,1000);
  const q2=prepareQuote(signReceipt({...receipt,providerId:alternate.providerId},b.privateKey),alternate,scope,1000);
  assert.equal(q.sourceId,q2.sourceId); assert.notEqual(q.receiptHash,q2.receiptHash);
});
test('Hedera relay value conversion is exact',()=>{
  assert.equal(tinybarsToWeibars(100_000_000n),10n**18n);
  assert.equal(tinybarsToWeibars(1n),10n**10n);
  assert.throws(()=>tinybarsToWeibars(-1n));
});
