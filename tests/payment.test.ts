import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePayment,invoiceMemo,verifyPayment} from '../src/agent/payment.ts';
const payer='0.0.12345',txId=payer+'-1796460000-000000001';
const input={issue:'4',payer,txId,createdAt:'2026-12-05T08:00:00Z'};
function record(){return {transaction_id:txId,result:'SUCCESS',name:'CRYPTOTRANSFER',nonce:0,scheduled:false,consensus_timestamp:'1796460001.000000001',memo_base64:Buffer.from(invoiceMemo('4')).toString('base64'),charged_tx_fee:100,transfers:[{account:payer,amount:-100000100},{account:'0.0.11699006',amount:100000000},{account:'0.0.802',amount:100}],token_transfers:[],nft_transfers:[]};}
test('accepts exact confirmed payment',()=>assert.equal(validatePayment({...input,record:record()}).receivedTinybars,'100000000'));
test('rejects wrong issue memo',()=>assert.throws(()=>validatePayment({...input,issue:'5',record:record()})));
test('rejects wrong payer',()=>assert.throws(()=>validatePayment({...input,payer:'0.0.999',record:record()})));
test('rejects known internal payer',()=>assert.throws(()=>validatePayment({...input,payer:'0.0.11710351',record:record()})));
test('rejects failed transaction',()=>assert.throws(()=>validatePayment({...input,record:{...record(),result:'FAIL_INVALID'}})));
test('rejects prior payment',()=>assert.throws(()=>validatePayment({...input,createdAt:'2026-12-06T00:00:00Z',record:record()})));
test('rejects underpayment',()=>{const r=record();r.transfers[1].amount=99999999;assert.throws(()=>validatePayment({...input,record:r}));});
test('rejects unexpected additional debit',()=>{const r=record();r.transfers.push({account:'0.0.999',amount:-1},{account:'0.0.998',amount:1});assert.throws(()=>validatePayment({...input,record:r}));});
test('rejects token transfers',()=>assert.throws(()=>validatePayment({...input,record:{...record(),token_transfers:[{}]}})));
test('rejects missing mirror confirmation',async()=>{const mock=async()=>new Response(JSON.stringify({transactions:[]}));await assert.rejects(verifyPayment(input,mock as typeof fetch));});
test('accepts a unique mirror confirmation',async()=>{const mock=async()=>new Response(JSON.stringify({transactions:[record()]}));assert.equal((await verifyPayment(input,mock as typeof fetch)).recipient,'0.0.11699006');});
