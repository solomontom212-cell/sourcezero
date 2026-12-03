import {readFileSync} from 'node:fs';
import {createPublicKey} from 'node:crypto';
import {createPublicClient,http,verifyMessage} from 'viem';
import {privateKeyToAccount} from 'viem/accounts';
import {sepolia} from 'viem/chains';
import {providerMessage,providerKeys,type ProviderClaim} from '../src/identity/provider.ts';

const client=createPublicClient({chain:sepolia,transport:http(process.env.SEPOLIA_RPC_URL||undefined,{timeout:30000,retryCount:1})});
const keys=JSON.parse(readFileSync('.env.providers.json','utf8'));
const requested=process.argv[2];
const names=['research.sourcezero.eth','data.sourcezero.eth'];
if(requested&&!names.includes(requested)) throw Error('Unknown provider');
for(const name of names.filter(n=>!requested||n===requested)){
 const role=name.startsWith('research.')?'research':'data';
 const account=privateKeyToAccount(keys[name].evmPrivateKey);
 const receiptKey=createPublicKey(keys[name].receiptPrivateKey).export({format:'der',type:'spki'}).toString('base64');
 const claim:ProviderClaim={name,address:account.address.toLowerCase(),receiptKey,role};
 const message=providerMessage(claim);
 const proof=await account.signMessage({message});
 if(!await verifyMessage({address:account.address,message,signature:proof})) throw Error('Local proof validation failed');
 const expected=[claim.address,receiptKey,proof,role];
 const key=process.argv[3];
 if(key){
   const index=providerKeys.findIndex(k=>k===key);
   if(index<0||!requested)throw Error('Specify a provider name and public record key');
   console.log(expected[index]);continue;
 }
 console.log(name);
 for(let i=0;i<providerKeys.length;i++){
   const actual=await client.getEnsText({name,key:providerKeys[i],strict:true});
   console.log(providerKeys[i]+': '+(actual===expected[i]?'MATCH':actual?'MISMATCH (published length '+actual.length+', expected '+expected[i].length+')':'MISSING'));
 }
}
