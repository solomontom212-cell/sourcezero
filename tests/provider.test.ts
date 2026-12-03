import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {resolveProvider,providerKeys,providerMessage,parseProvider} from '../src/identity/provider.ts';
const name='research.sourcezero.eth';
const addr='0x'+'1'.repeat(40);
const key=generateKeyPairSync('ed25519').publicKey.export({format:'der',type:'spki'}).toString('base64');
const proof='0x'+'a'.repeat(130);
const records=[addr,key,proof,'research'];
const read=async(_n:string,k:typeof providerKeys[number])=>records[providerKeys.indexOf(k)];
test('provider proof is checked against name, receipt key, role and payment address',async()=>{
 const p=await resolveProvider(name,read,async(a,m,s)=>a===addr&&s===proof&&m===providerMessage({name,address:addr,receiptKey:key,role:'research'}));
 assert.equal(p.evmAddress,addr);
 assert.equal(p.publicKey.asymmetricKeyType,'ed25519');
});
test('provider rejects failed proof and malformed or foreign identities',async()=>{
 await assert.rejects(resolveProvider(name,read,async()=>false));
 assert.throws(()=>parseProvider('other.eth',records));
 assert.throws(()=>parseProvider(name,[addr,null,proof,'research']));
 assert.throws(()=>parseProvider(name,[addr,key,proof,'unknown']));
});
