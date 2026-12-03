import {createPublicClient,http,verifyMessage,getAddress} from 'viem';
import {sepolia} from 'viem/chains';
import {resolveProvider} from '../src/identity/provider.ts';
const client=createPublicClient({chain:sepolia,transport:http(process.env.SEPOLIA_RPC_URL||undefined,{timeout:30000,retryCount:1})});
if(await client.getChainId()!==11155111)throw Error('Expected Sepolia');
for(const name of ['research.sourcezero.eth','data.sourcezero.eth']){
 const provider=await resolveProvider(name,(name,key)=>client.getEnsText({name,key,strict:true}),
 (address,message,signature)=>verifyMessage({address:getAddress(address),message,signature:signature as `0x${string}`}));
 console.log(JSON.stringify({name:provider.name,address:provider.evmAddress,role:provider.role,paymentKeyProof:true,receiptKey:provider.publicKey.export({format:'der',type:'spki'}).toString('base64')}));
}
