import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseRecommendation,rankOffers} from '../src/agent/inference.ts';
test('model output accepts only unique known offer IDs',()=>{
 assert.deepEqual(parseRecommendation('{"offerIds":["b","a"]}',['a','b']),['b','a']);
 assert.deepEqual(parseRecommendation('{"offerIds":[]}', ['a']),[]);
 for(const raw of ['{"offerIds":["unknown"]}','{"offerIds":["a","a"]}','{"offerIds":["a"],"execute":true}','not json'])assert.throws(()=>parseRecommendation(raw,['a']));
});
test('inference validates live API shaped output and fails closed on errors',async()=>{
 const offers=[{id:'a',description:'relevant',priceTinybars:'10'}];
 const fake=(async()=>new Response(JSON.stringify({model:'test-model',choices:[{finish_reason:'stop',message:{content:'{"offerIds":["a"]}'}}],usage:{prompt_tokens:1,completion_tokens:2}}),{status:200,headers:{'Content-Type':'application/json'}})) as typeof fetch;
 assert.deepEqual((await rankOffers('test',offers,10n,'dummy',fake)).offerIds,['a']);
 await assert.rejects(rankOffers('test',offers,10n,'dummy',(async()=>new Response('',{status:429})) as typeof fetch),/429/);
 await assert.rejects(rankOffers('test',offers,10n,'dummy',(async()=>new Response('OK',{status:200})) as typeof fetch),/non-JSON/);
});
