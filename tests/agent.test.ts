import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {sha256,signReceipt} from '../src/provenance/core.ts';
import {planPurchases} from '../src/agent/plan.ts';
import type {VerifiedProvider} from '../src/identity/provider.ts';
const scope={buyerId:'buyer',taskId:'task'};
const a=generateKeyPairSync('ed25519'), b=generateKeyPairSync('ed25519');
const research='research.sourcezero.eth', data='data.sourcezero.eth';
const providers=new Map<string,VerifiedProvider>([[research,{name:research,evmAddress:'0x'+'1'.repeat(40),publicKey:a.publicKey,role:'research'}],[data,{name:data,evmAddress:'0x'+'2'.repeat(40),publicKey:b.publicKey,role:'data'}]]);
function offer(id:string,providerId:string,price:string,source='one'){
 const r={...scope,providerId,sourceUrl:'https://example.org/'+source,contentHash:sha256(source),price,nonce:id,expiresAt:20000};
 return {id,signed:signReceipt(r,providerId===research?a.privateKey:b.privateKey)};
}
test('planner chooses cheaper exact duplicate and rejects other seller',()=>{
 const result=planPurchases([offer('expensive',research,'8'),offer('cheap',data,'3')],['expensive'],providers,scope,10n,1000);
 assert.equal(result.plannedSpend,3n);
 assert.equal(result.decisions.find(d=>d.id==='cheap')?.status,'accepted');
 assert.equal(result.decisions.find(d=>d.id==='expensive')?.status,'duplicate-source');
});
test('planner ignores unknown model IDs, enforces scope and budget',()=>{
 const result=planPurchases([offer('first',research,'4'),offer('second',data,'5','two'),offer('unused',data,'1','three')],['unknown','first','first','second'],providers,scope,6n,1000);
 assert.equal(result.remaining,2n);
 assert.equal(result.decisions.find(d=>d.id==='second')?.status,'over-budget');
 assert.equal(result.decisions.find(d=>d.id==='unused')?.status,'not-selected');
});
test('planner rejects tampered receipts regardless of model preference',()=>{
 const x=offer('tampered',research,'4');x.signed.receipt.price='1';
 const result=planPurchases([x],['tampered'],providers,scope,10n,1000);
 assert.equal(result.plannedSpend,0n);assert.equal(result.decisions[0].status,'invalid');
});
