import { Client, PrivateKey, AccountId, TransferTransaction, Hbar } from '@hashgraph/sdk';
import { createPublicClient, http, verifyMessage, getAddress } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { resolveProvider } from '../src/identity/provider.ts';

const expected = {
 'research.sourcezero.eth':'0xed867963994e4f40dc70f26b2252030f4f6c7d8e',
 'data.sourcezero.eth':'0x53071412924ba675eb821fb3a2a7d81bafc24419',
} as const;
const operatorId='0.0.11699006';
const operatorAddress='0x45522d397cda2795e0059676b0035b4012c7a407';
const mirror='https://testnet.mirrornode.hedera.com/api/v1/accounts/';
const ens=createPublicClient({chain:sepolia,transport:http(undefined,{timeout:30000,retryCount:1})});
async function lookup(address:string) {
 const res=await fetch(mirror+address,{signal:AbortSignal.timeout(20000)});
 if(res.status===404)return null;
 if(!res.ok)throw Error('Mirror lookup failed: '+res.status);
 const account=await res.json();
 if(account.deleted||account.evm_address?.toLowerCase()!==address.toLowerCase())throw Error('Mirror identity mismatch');
 return account;
}
async function main(){
 if(await ens.getChainId()!==11155111)throw Error('Expected Sepolia');
 const providers=await Promise.all(Object.entries(expected).map(async([name,address])=>{
  const p=await resolveProvider(name,(name,key)=>ens.getEnsText({name,key,strict:true}),
   (address,message,signature)=>verifyMessage({address:getAddress(address),message,signature:signature as `0x${string}`}));
  if(p.evmAddress!==address||p.role!==name.split('.')[0])throw Error('Provider differs from approved identity');
  return p;
 }));
 const key=(process.env.HEDERA_TESTNET_PRIVATE_KEY??'').replace(/^0x/,'');
 if(!/^[0-9a-fA-F]{64}$/.test(key)||privateKeyToAccount(('0x'+key) as `0x${string}`).address.toLowerCase()!==operatorAddress)throw Error('Unexpected testnet operator');
 if((await lookup(operatorAddress))?.account!==operatorId)throw Error('Operator account mismatch');
 const client=Client.forTestnet().setOperator(operatorId,PrivateKey.fromStringECDSA(key));
 try {
  for(const p of providers){
   let account=await lookup(p.evmAddress);
   if(!account){
    const tx=await new TransferTransaction()
     .addHbarTransfer(operatorId,new Hbar(-0.1))
     .addHbarTransfer(AccountId.fromEvmAddress(0,0,p.evmAddress.replace(/^0x/,'')),new Hbar(0.1))
     .setMaxTransactionFee(new Hbar(2)).execute(client);
    const receipt=await tx.getReceipt(client);
    if(receipt.status.toString()!=='SUCCESS')throw Error('Funding failed');
    console.log('Testnet setup transfer',p.name,tx.transactionId.toString());
    for(let i=0;i<15&&!account;i++){
     await new Promise(r=>setTimeout(r,2000));
     account=await lookup(p.evmAddress);
    }
    if(!account)throw Error('Mirror did not confirm account. Inspect transaction before retrying.');
   }
   console.log(JSON.stringify({name:p.name,address:p.evmAddress,accountId:account.account,balanceTinybars:account.balance?.balance,keyAssigned:Boolean(account.key?.key),kind:'internal testnet setup, not revenue'}));
  }
 }finally{client.close();}
}
try{await main();}catch{console.error('Provider setup failed. Inspect the last public checkpoint before retrying.');process.exitCode=1;}
