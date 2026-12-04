import {sha256} from '../provenance/core.ts';

export const requestPrefix='SourceZero testnet request\n\n';
const base='https://testnet.mirrornode.hedera.com/api/v1/';
const catalog=[
 {id:'supply',path:'network/supply',description:'Current Hedera testnet total and released HBAR supply'},
 {id:'rate',path:'network/exchangerate',description:'Current and next Hedera testnet HBAR exchange-rate records'},
 {id:'account',path:'accounts/0.0.11699006',description:'SourceZero testnet agent account balance and public account metadata'}
] as const;
export function parseCustomerRequest(issue:any,number:string):string{
 if(!/^[1-9][0-9]{0,8}$/.test(number)||issue?.number!==Number(number)||issue?.pull_request||issue?.state!=='open'||issue?.title!=='[SourceZero] Testnet information request'||typeof issue?.body!=='string')throw Error('Not an open SourceZero customer request');
 const body=issue.body.replace(/\r\n/g,'\n');
 if(!body.startsWith(requestPrefix))throw Error('Invalid request format');
 const task=body.slice(requestPrefix.length).trim();
 if(task.length<10||task.length>500)throw Error('Request must be 10–500 characters');
 return task;
}
export async function getCustomerRequest(number:string,request:typeof fetch=fetch){
 if(!/^[1-9][0-9]{0,8}$/.test(number))throw Error('Invalid issue number');
 const res=await request('https://api.github.com/repos/solomontom212-cell/sourcezero/issues/'+number,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('Request lookup HTTP '+res.status);
 return parseCustomerRequest(await res.json(),number);
}
export async function loadCustomerOffers(request:typeof fetch=fetch){
 const sources=await Promise.all(catalog.map(async s=>{
  const url=base+s.path;
  const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('Source HTTP '+res.status);
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(!bytes.length||bytes.length>65536)throw Error('Unexpected source size');
  const snapshot=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  JSON.parse(snapshot);
  if(sha256(snapshot)!==sha256(bytes))throw Error('Snapshot encoding mismatch');
  return {...s,url,snapshot,contentHash:sha256(bytes)};
 }));
 const research='research.sourcezero.eth',data='data.sourcezero.eth';
 return [
  {...sources[0],id:'a',provider:research,priceTinybars:'100000'},
  {...sources[0],id:'b',provider:data,priceTinybars:'60000'},
  {...sources[1],id:'c',provider:data,priceTinybars:'30000'},
  {...sources[2],id:'d',provider:research,priceTinybars:'20000'}
 ];
}
