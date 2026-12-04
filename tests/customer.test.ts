import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCustomerRequest,requestPrefix,loadCustomerOffers} from '../src/agent/customer.ts';
import {sha256} from '../src/provenance/core.ts';

test('customer request accepts only bounded, open, correctly formatted public issues',()=>{
 const issue={number:12,state:'open',title:'[SourceZero] Testnet information request',body:requestPrefix+'Find the testnet HBAR supply.'};
 assert.equal(parseCustomerRequest(issue,'12'),'Find the testnet HBAR supply.');
 for(const invalid of [{...issue,state:'closed'},{...issue,title:'Other'},{...issue,pull_request:{}},{...issue,body:requestPrefix+'x'.repeat(501)},{...issue,body:'Other'}]) assert.throws(()=>parseCustomerRequest(invalid,'12'));
 assert.throws(()=>parseCustomerRequest(issue,'13'));
});
test('customer catalog uses fixed sources, hashes actual snapshots and creates comparable offers',async()=>{
 const seen:string[]=[];
 const mock=(async(url:string)=>{seen.push(url);return new Response(JSON.stringify({source:url,value:42}));}) as typeof fetch;
 const rows=await loadCustomerOffers(mock);
 assert.equal(seen.length,3);
 assert.ok(seen.every(u=>u.startsWith('https://testnet.mirrornode.hedera.com/api/v1/')));
 assert.equal(rows[0].url,rows[1].url);
 assert.equal(rows[0].contentHash,rows[1].contentHash);
 assert.equal(rows[0].contentHash,sha256(rows[0].snapshot));
 assert.equal(rows[1].priceTinybars,'60000');
 await assert.rejects(loadCustomerOffers((async()=>new Response('',{status:503})) as typeof fetch),/503/);
});
