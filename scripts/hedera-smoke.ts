import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, generateKeyPairSync } from 'node:crypto';
import { Client, PrivateKey, AccountCreateTransaction, TopicCreateTransaction, TopicMessageSubmitTransaction, Hbar } from '@hashgraph/sdk';
import { createPublicClient, createWalletClient, defineChain, http, encodeAbiParameters, keccak256, toHex, hashMessage, parseSignature, getAddress, BaseError, ContractFunctionRevertedError } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sha256, signReceipt } from '../src/provenance/core.ts';
import { prepareQuote, taskHash, tinybarsToWeibars } from '../src/settlement/quote.ts';

const rpc = 'https://testnet.hashio.io/api';
const contract = getAddress('0x81ffc3fd117641ce8320d85b516198df06e98b25');
const operatorId = '0.0.11699006';
const expectedAgent = '0x45522d397cda2795e0059676b0035b4012c7a407';
const chain = defineChain({id:296,name:'Hedera Testnet',nativeCurrency:{name:'HBAR',symbol:'HBAR',decimals:18},rpcUrls:{default:{http:[rpc]}}});
const abi = JSON.parse(readFileSync('out/SourceZeroSettlement.sol/SourceZeroSettlement.json','utf8')).abi;
const key = (process.env.HEDERA_TESTNET_PRIVATE_KEY ?? '').replace(/^0x/,'');
assert.match(key,/^[a-fA-F0-9]{64}$/,'Missing dedicated testnet key');
const account = privateKeyToAccount(('0x'+key) as `0x${string}`);
assert.equal(account.address.toLowerCase(),expectedAgent,'Unexpected testnet signer');
const transport = http(rpc,{timeout:30000,retryCount:1});
const publicClient = createPublicClient({chain,transport});
const wallet = createWalletClient({account,chain,transport});
const sdkKey = PrivateKey.fromStringECDSA(key);
const client = Client.forTestnet().setOperator(operatorId,sdkKey);
client.setDefaultMaxTransactionFee(new Hbar(2));
const scope={buyerId:account.address.toLowerCase(),taskId:'smoke-'+randomUUID()};
const id=taskHash(scope.taskId);
const budget=1_000_000n, price=100_000n;
let opened=false, topicId:string|undefined;
let paid=false;
const evidence:Record<string,unknown>={kind:'internal-testnet-smoke',externalRevenueTinybars:'0',taskId:id,contract,agent:account.address};
async function submit(event:string, fields:Record<string,unknown>) {
  assert.ok(topicId);
  const message=JSON.stringify({schema:'sourcezero.audit.v1',kind:'internal-testnet-smoke',taskId:id,contract,event,...fields});
  const response=await new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(message).execute(client);
  const receipt=await response.getReceipt(client);
  console.log('HCS',event,response.transactionId.toString(),receipt.status.toString());
}
async function send(functionName:string,args:unknown[],value=0n){
  const gasPrice=await publicClient.getGasPrice();
  const hash=await wallet.writeContract({address:contract,abi,functionName,args,value,gas:350_000n,gasPrice,type:'legacy'} as any);
  console.log('Broadcast',functionName,hash);
  const receipt=await publicClient.waitForTransactionReceipt({hash,timeout:90000,confirmations:1});
  assert.equal(receipt.status,'success',functionName+' failed');
  console.log('Confirmed',functionName,hash);
  return hash;
}
async function taskState(expected:bigint,closed:boolean) {
  for(let i=0;i<12;i++){
    try {
      const state=await publicClient.readContract({address:contract,abi,functionName:'tasks',args:[account.address,id]}) as [bigint,boolean,boolean];
      if(state[0]===expected && state[1] && state[2]===closed)return;
    } catch { /* mirror may lag */ }
    await new Promise(r=>setTimeout(r,2000));
  }
  throw Error('On-chain task state did not match');
}
async function provider(label:string, createAccount:boolean){
  const k=PrivateKey.generateECDSA();
  const evm=privateKeyToAccount(('0x'+k.toStringRaw()) as `0x${string}`);
  if(createAccount){
    const tx=await new AccountCreateTransaction().setKey(k.publicKey).setAlias(k.publicKey.toEvmAddress()).setInitialBalance(new Hbar(0)).execute(client);
    const receipt=await tx.getReceipt(client);
    console.log('Disposable test provider',label,receipt.accountId?.toString(),evm.address);
  }
  const keys=generateKeyPairSync('ed25519');
  const r={...scope,providerId:label,sourceUrl:'https://example.org/sourcezero-smoke-fixture',contentHash:sha256('synthetic test fixture, not purchased research'),price:price.toString(),nonce:randomUUID(),expiresAt:Date.now()+600000};
  const signed=signReceipt(r,keys.privateKey);
  const quote=prepareQuote(signed,{providerId:label,publicKey:keys.publicKey,evmAddress:evm.address},scope);
  const raw=keccak256(encodeAbiParameters(
    [{type:'bytes32'},{type:'uint256'},{type:'address'},{type:'address'},{type:'bytes32'},{type:'bytes32'},{type:'bytes32'},{type:'address'},{type:'uint256'},{type:'bytes32'},{type:'uint256'}],
    [keccak256(toHex('SourceZeroSettlement/quote/v1')),296n,contract,account.address,quote.taskId,quote.sourceId,quote.receiptHash,quote.provider,quote.amount,quote.nonce,quote.expiresAt]));
  const actual=await publicClient.readContract({address:contract,abi,functionName:'quoteDigest',args:[account.address,quote]});
  assert.equal(actual,hashMessage({raw}),'Quote digest mismatch');
  const sig=parseSignature(await evm.signMessage({message:{raw}}));
  return {quote,args:[quote,27+Number(sig.yParity),sig.r,sig.s]};
}
async function main(){
  assert.equal(await publicClient.getChainId(),296);
  assert.ok((await publicClient.getCode({address:contract}))?.length!>2,'Contract bytecode missing');
  const tx=await new TopicCreateTransaction().setTopicMemo('SourceZero internal testnet evidence').setSubmitKey(sdkKey.publicKey).execute(client);
  topicId=(await tx.getReceipt(client)).topicId?.toString();
  assert.ok(topicId);console.log('HCS topic:',topicId);
  evidence.topicId=topicId;
  const a=await provider('fixture-a',true), b=await provider('fixture-b',false);
  assert.equal(a.quote.sourceId,b.quote.sourceId);
  try {
    const open=await send('openTask',[id],tinybarsToWeibars(budget)); opened=true;
    evidence.openTransaction=open;
    await taskState(budget,false);
    await submit('task-opened',{txHash:open,budgetTinybars:budget.toString()});
    const payment=await send('settle',a.args);paid=true;
    evidence.paymentTransaction=payment;
    await taskState(budget-price,false);
    await submit('provider-paid',{txHash:payment,provider:a.quote.provider,sourceId:a.quote.sourceId,receiptHash:a.quote.receiptHash,amountTinybars:price.toString()});
    let duplicate=false;
    try {
      await publicClient.simulateContract({address:contract,abi,functionName:'settle',args:b.args,account:account.address} as any);
    } catch(err) {
      const reverted=err instanceof BaseError ? err.walk(e=>e instanceof ContractFunctionRevertedError) : null;
      if(reverted instanceof ContractFunctionRevertedError && reverted.data?.errorName==='Duplicate') duplicate=true;
      else throw Error('Duplicate simulation failed without verified Duplicate error');
    }
    assert.equal(duplicate,true,'Duplicate unexpectedly accepted');
    await taskState(budget-price,false);
    evidence.duplicate='verified simulation revert; no broadcast';
    await submit('duplicate-simulation-rejected',{sourceId:b.quote.sourceId,provider:b.quote.provider,avoidedQuoteTinybars:price.toString()});
  } finally {
    if(opened){
      const refund=await send('closeTask',[id]);
      evidence.closeTransaction=refund;
      await taskState(0n,true);
      await submit('task-closed',{txHash:refund,refundTinybars:(budget-(paid?price:0n)).toString()});
    }
  }
  console.log('SOURCEZERO_EVIDENCE',JSON.stringify(evidence));
}
try { await main(); } catch(err) {
  // Do not dump SDK error objects or credentials into public logs.
  const msg=err instanceof Error ? err.message : 'Unknown error';
  console.error('Smoke test failed:',msg.replaceAll(key,'[redacted]').slice(0,500));
  console.log('Partial evidence',JSON.stringify(evidence));
  process.exitCode=1;
} finally { client.close(); }
