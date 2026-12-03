import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveIdentity, recordKeys, type IdentityReader } from '../src/identity/resolve.ts';
const a='0x'+'1'.repeat(40), b='0x'+'2'.repeat(40), c='0x'+'3'.repeat(40);
const records=['296','hedera-testnet',b,'0.0.42',c];
function reader(values=records, eth:string|null=a):IdentityReader {
 return {address:async()=>eth,text:async(_name,key)=>values[recordKeys.indexOf(key)]??null};
}
test('identity resolves all records dynamically',async()=>{
 const result=await resolveIdentity('example.eth',reader());
 assert.deepEqual(result,{name:'example.eth',ethereumAddress:a,chainId:296,network:'hedera-testnet',settlement:b,auditTopic:'0.0.42',agentAddress:c});
 const replacement='0x'+'4'.repeat(40);
 assert.equal((await resolveIdentity('example.eth',reader([...records.slice(0,4),replacement]))).agentAddress,replacement);
});
test('identity rejects missing or invalid address and missing text',async()=>{
 await assert.rejects(resolveIdentity('example.eth',reader(records,null)));
 await assert.rejects(resolveIdentity('example.eth',reader(records.slice(0,4))));
 await assert.rejects(resolveIdentity('example.eth',reader([...records.slice(0,4),'0x'+'0'.repeat(40)])));
});
test('identity rejects unsupported network and invalid audit topic',async()=>{
 await assert.rejects(resolveIdentity('example.eth',reader(['1',...records.slice(1)])));
 await assert.rejects(resolveIdentity('example.eth',reader([records[0],'hedera-mainnet',...records.slice(2)])));
 await assert.rejects(resolveIdentity('example.eth',reader([...records.slice(0,3),'bad',c])));
});
