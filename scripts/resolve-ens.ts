import { createPublicClient, http, isAddress, getAddress, defineChain } from 'viem';
import { sepolia } from 'viem/chains';
import { normalize } from 'viem/ens';
import { resolveIdentity } from '../src/identity/resolve.ts';
const name=normalize(process.argv[2]??'sourcezero.eth');
const client=createPublicClient({chain:sepolia,transport:http(process.env.SEPOLIA_RPC_URL||undefined,{timeout:30000,retryCount:1})});
if(await client.getChainId()!==11155111) throw Error('Expected Sepolia');
const identity=await resolveIdentity(name,{
 address:name=>client.getEnsAddress({name,strict:true}),
 text:(name,key)=>client.getEnsText({name,key,strict:true}),
});
if(!isAddress(identity.settlement)||!isAddress(identity.agentAddress)) throw Error('Invalid resolved address');
const hedera=defineChain({id:296,name:'Hedera Testnet',nativeCurrency:{name:'HBAR',symbol:'HBAR',decimals:18},rpcUrls:{default:{http:['https://testnet.hashio.io/api']}}});
const h=createPublicClient({chain:hedera,transport:http(undefined,{timeout:30000,retryCount:1})});
if(await h.getChainId()!==296) throw Error('Expected Hedera Testnet');
const code=await h.getCode({address:getAddress(identity.settlement)});
if(!code||code==='0x') throw Error('Resolved settlement has no bytecode');
const res=await fetch('https://testnet.mirrornode.hedera.com/api/v1/topics/'+identity.auditTopic,{signal:AbortSignal.timeout(30000)});
if(!res.ok) throw Error('Resolved topic not found: '+res.status);
const topic=await res.json();
if(topic.topic_id!==identity.auditTopic||topic.deleted===true) throw Error('Invalid topic');
console.log(JSON.stringify({identity,checks:{ensChainId:11155111,hederaChainId:296,settlementBytecodePresent:true,auditTopicPresent:true},limitations:'Published address claims are not proof of control. No payment sent.'},null,2));
