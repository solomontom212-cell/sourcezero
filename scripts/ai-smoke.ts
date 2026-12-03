import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {sha256,signReceipt} from '../src/provenance/core.ts';
import {rankOffers} from '../src/agent/inference.ts';
import {planPurchases} from '../src/agent/plan.ts';
import type {VerifiedProvider} from '../src/identity/provider.ts';
const a=generateKeyPairSync('ed25519'),b=generateKeyPairSync('ed25519');
const scope={buyerId:'internal-fixture-buyer',taskId:randomUUID()};
const providers=new Map<string,VerifiedProvider>([
 ['fixture-research',{name:'fixture-research',evmAddress:'0x'+'1'.repeat(40),publicKey:a.publicKey,role:'research'}],
 ['fixture-data',{name:'fixture-data',evmAddress:'0x'+'2'.repeat(40),publicKey:b.publicKey,role:'data'}]
]);
const rows=[
 {id:'a',provider:'fixture-research',description:'Synthetic offer: Hedera consensus overview, source X',priceTinybars:'100000',source:'consensus'},
 {id:'b',provider:'fixture-data',description:'Synthetic offer: same Hedera consensus overview, source X',priceTinybars:'60000',source:'consensus'},
 {id:'c',provider:'fixture-research',description:'Synthetic offer: unrelated cake recipe',priceTinybars:'30000',source:'cake'},
 {id:'d',provider:'fixture-data',description:'Synthetic offer: explanation of Hedera transaction finality, source Y',priceTinybars:'30000',source:'finality'}
];
const budget=100000n;
const result=await rankOffers('Find relevant information about Hedera consensus and transaction finality.',rows.map(({id,description,priceTinybars})=>({id,description,priceTinybars})),budget,process.env.GITHUB_TOKEN??'');
const offers=rows.map(r=>({id:r.id,signed:signReceipt({...scope,providerId:r.provider,sourceUrl:'https://example.org/'+r.source,contentHash:sha256(r.source),price:r.priceTinybars,nonce:r.id,expiresAt:Date.now()+300000},r.provider==='fixture-research'?a.privateKey:b.privateKey)}));
const plan=planPurchases(offers,result.offerIds,providers,scope,budget);
console.log(JSON.stringify({kind:'internal synthetic offer inference; no payment',inference:result,decisions:plan.decisions.map(({id,status,reason})=>({id,status,reason})),budgetTinybars:budget.toString(),plannedSpendTinybars:plan.plannedSpend.toString(),remainingTinybars:plan.remaining.toString()},null,2));
if(!plan.decisions.some(d=>d.status==='accepted'))throw Error('No accepted offer; inspect model decision');
