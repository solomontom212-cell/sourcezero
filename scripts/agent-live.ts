import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPrivateKey,createPublicKey,randomUUID} from 'node:crypto';
import {createPublicClient,createWalletClient,http,defineChain,getAddress,verifyMessage,parseAbi,encodeAbiParameters,keccak256,toHex,hashMessage,parseSignature,decodeEventLog} from 'viem';
import {sepolia} from 'viem/chains';
import {privateKeyToAccount} from 'viem/accounts';
import {Client,PrivateKey,Hbar,TopicMessageSubmitTransaction} from '@hashgraph/sdk';
import {resolveIdentity} from '../src/identity/resolve.ts';
import {resolveProvider, type VerifiedProvider} from '../src/identity/provider.ts';
import {rankOffers} from '../src/agent/inference.ts';
import {getCustomerRequest,loadCustomerOffers,parseCustomerRequest} from '../src/agent/customer.ts';
import {verifyPayment} from '../src/agent/payment.ts';
import {planPurchases} from '../src/agent/plan.ts';
import {sha256,signReceipt} from '../src/provenance/core.ts';
import {prepareQuote,taskHash,tinybarsToWeibars} from '../src/settlement/quote.ts';
const execute=process.argv.includes('--execute');
const requestArg=process.argv.indexOf('--request');
const requestNumber=requestArg<0?null:(process.argv[requestArg+1]??'');
const paidArg=process.argv.indexOf('--paid');
const paidMode=paidArg>=0;
const kind=requestNumber===null?'internal-testnet-fixture':'customer-testnet-request';
const rpc='https://testnet.hashio.io/api';
const chain=defineChain({id:296,name:'Hedera Testnet',nativeCurrency:{name:'HBAR',symbol:'HBAR',decimals:18},rpcUrls:{default:{http:[rpc]}}});
const abi=parseAbi([
 'function openTask(bytes32 taskId) payable',
 'struct Quote { bytes32 taskId; bytes32 sourceId; bytes32 receiptHash; address provider; uint256 amount; bytes32 nonce; uint256 expiresAt; }',
 'function quoteDigest(address agent, Quote q) view returns (bytes32)',
 'function settle(Quote q,uint8 v,bytes32 r,bytes32 s)',
 'function closeTask(bytes32 taskId)',
 'function tasks(address,bytes32) view returns (uint256 remaining,bool opened,bool closed)',
 'function paidSource(address,bytes32,bytes32) view returns (bool)',
 'event SourcePaid(address indexed agent,bytes32 indexed taskId,bytes32 indexed sourceId,address provider,uint256 amount,bytes32 receiptHash)',
 'event TaskClosed(address indexed agent,bytes32 indexed taskId,uint256 refund)',
]);
const ens=createPublicClient({chain:sepolia,transport:http(process.env.SEPOLIA_RPC_URL||undefined,{timeout:30000,retryCount:1})});
// Public client only: bounded transport retries for read-only RPC calls.
// The separate signing/broadcast client below must retain retryCount:0.
const h=createPublicClient({chain,transport:http(rpc,{timeout:30000,retryCount:2,retryDelay:1500})});
const buyer='0x45522d397cda2795e0059676b0035b4012c7a407';
const operatorId='0.0.11699006';
const pinnedContract='0x81ffc3fd117641ce8320d85b516198df06e98b25';
const pinnedTopic='0.0.11717668';
const known={'research.sourcezero.eth':'0.0.11719613','data.sourcezero.eth':'0.0.11719617'} as const;
const secrets=JSON.parse(readFileSync('.env.providers.json','utf8'));
const budget=100000n;
const json=(v:unknown)=>JSON.stringify(v,(_k,x)=>typeof x==='bigint'?x.toString():x);
const evidence:Record<string,unknown>={kind,externalRevenueTinybars:'0',execution:execute};
let checkpoint='arguments';
async function main(){
 if(paidMode)assert.ok(requestNumber&&/^[1-9][0-9]{0,8}$/.test(requestNumber)&&process.argv[paidArg+1]&&process.argv[paidArg+2],'Paid mode requires --request N --paid PAYER TRANSACTION_ID');
 checkpoint='sepolia-chain-id';
 assert.equal(await ens.getChainId(),11155111);
 checkpoint='hedera-chain-id';
 assert.equal(await h.getChainId(),296);
 checkpoint='ens-agent-resolution';
 const identity=await resolveIdentity('sourcezero.eth',{address:name=>ens.getEnsAddress({name,strict:true}),text:(name,key)=>ens.getEnsText({name,key,strict:true})});
 checkpoint='pinned-agent-route';
 assert.equal(identity.agentAddress,buyer);assert.equal(identity.settlement,pinnedContract);assert.equal(identity.auditTopic,pinnedTopic);
 const contract=getAddress(identity.settlement);
 checkpoint='settlement-bytecode';
 assert.ok((await h.getCode({address:contract}))?.length!>2);
 checkpoint='hcs-topic';
 const topic=await fetch('https://testnet.mirrornode.hedera.com/api/v1/topics/'+identity.auditTopic,{signal:AbortSignal.timeout(20000)});
 assert.ok(topic.ok);assert.equal((await topic.json()).deleted,false);
 const providers=new Map<string,VerifiedProvider>();
 const signers=new Map<string,ReturnType<typeof privateKeyToAccount>>();
 for(const [name,id] of Object.entries(known)){
  checkpoint='ens-provider-resolution:'+name;
  const p=await resolveProvider(name,(n,k)=>ens.getEnsText({name:n,key:k,strict:true}),(address,message,signature)=>verifyMessage({address:getAddress(address),message,signature:signature as `0x${string}`}));
  checkpoint='local-provider-key-binding:'+name;
  const signer=privateKeyToAccount(secrets[name].evmPrivateKey);
  assert.equal(signer.address.toLowerCase(),p.evmAddress);
  assert.equal(createPublicKey(secrets[name].receiptPrivateKey).export({format:'der',type:'spki'}).toString('base64'),p.publicKey.export({format:'der',type:'spki'}).toString('base64'));
  checkpoint='provider-mirror-account:'+name;
  const res=await fetch('https://testnet.mirrornode.hedera.com/api/v1/accounts/'+p.evmAddress,{signal:AbortSignal.timeout(20000)});
  assert.ok(res.ok);const a=await res.json();assert.equal(a.account,id);assert.equal(a.evm_address.toLowerCase(),p.evmAddress);assert.equal(a.deleted,false);
  providers.set(name,p);signers.set(name,signer);
 }
 let payment:Awaited<ReturnType<typeof verifyPayment>>|null=null;
 let task:string;
 if(paidMode){
  checkpoint='paid-request-lookup';
  const res=await fetch('https://api.github.com/repos/solomontom212-cell/sourcezero/issues/'+requestNumber,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.ok(res.ok,'Customer request lookup failed');const issue=await res.json();
  checkpoint='paid-request-format';
  task=parseCustomerRequest(issue,requestNumber!);
  checkpoint='customer-payment-verification';
  payment=await verifyPayment({issue:requestNumber!,payer:process.argv[paidArg+1],txId:process.argv[paidArg+2],createdAt:issue.created_at});
  Object.assign(evidence,{paymentMode:'paid-pilot',payment,receivedTinybars:payment.receivedTinybars,paymentStatus:'received-not-yet-earned',customer:issue.user?.login});
 }else {checkpoint='sponsored-request-lookup';task=requestNumber===null?'Find relevant information about Hedera consensus and transaction finality.':await getCustomerRequest(requestNumber);}
 const scope={buyerId:buyer,taskId:requestNumber===null?'live-fixture-'+randomUUID():'sourcezero-customer-issue-'+requestNumber};
 const id=taskHash(scope.taskId);
 Object.assign(evidence,{taskId:id,contract,topicId:identity.auditTopic});
 checkpoint='existing-task-state';
 const taskState=await h.readContract({address:contract,abi,functionName:'tasks',args:[getAddress(buyer),id]});
 console.log('TASK_STATE',json({taskId:id,remainingTinybars:taskState[0],opened:taskState[1],closed:taskState[2]}));
 assert.equal(taskState[1],false,'Task already opened; inspect existing settlement and do not rerun');
 const research='research.sourcezero.eth', data='data.sourcezero.eth';
 const fixtureRows=[
 {id:'a',provider:research,description:'Synthetic offer: Hedera consensus overview, source X',priceTinybars:'100000',source:'consensus'},
 {id:'b',provider:data,description:'Synthetic offer: same Hedera consensus overview, source X',priceTinybars:'60000',source:'consensus'},
 {id:'c',provider:research,description:'Synthetic offer: unrelated cake recipe',priceTinybars:'30000',source:'cake'},
 {id:'d',provider:data,description:'Synthetic offer: explanation of Hedera transaction finality, source Y',priceTinybars:'30000',source:'finality'}
 ];
 checkpoint='source-catalog';
 const rows=requestNumber===null?fixtureRows.map(r=>({...r,url:'https://example.org/'+r.source,contentHash:sha256(r.source),snapshot:null})):await loadCustomerOffers();
 checkpoint='groq-inference';
 const result=await rankOffers(task,rows.map(({id,description,priceTinybars})=>({id,description,priceTinybars})),budget,process.env.GROQ_API_KEY??'');
 checkpoint='receipt-signing-and-planning';
 const offers=rows.map(r=>({id:r.id,signed:signReceipt({...scope,providerId:r.provider,sourceUrl:r.url,contentHash:r.contentHash,price:r.priceTinybars,nonce:randomUUID(),expiresAt:Date.now()+900000},createPrivateKey(secrets[r.provider].receiptPrivateKey))}));
 const plan=planPurchases(offers,result.offerIds,providers,scope,budget);
 const accepted=plan.decisions.filter(d=>d.status==='accepted');
 assert.ok(accepted.length>0&&accepted.length<=3);assert.ok(plan.plannedSpend<=budget);
 Object.assign(evidence,{...(requestNumber===null?{}:{requestNumber}),model:result,decisions:plan.decisions.map(({id,status,reason})=>({id,status,reason})),budgetTinybars:budget,plannedSpendTinybars:plan.plannedSpend});
 console.log('PLAN',json(evidence));
 const customerSources=rows.filter(r=>accepted.some(d=>d.id===r.id)).map(({id,provider,url,contentHash,snapshot,priceTinybars})=>({id,provider,url,contentHash,snapshot,priceTinybars}));
 if(requestNumber!==null&&!execute)console.log('CUSTOMER_PREVIEW',json({requestNumber,taskId:id,sources:customerSources}));
 if(!execute)return;
 checkpoint='operator-key-validation';
 const key=(process.env.HEDERA_TESTNET_PRIVATE_KEY??'').replace(/^0x/,'');
 assert.match(key,/^[0-9a-fA-F]{64}$/);
 const account=privateKeyToAccount(('0x'+key) as `0x${string}`);
 assert.equal(account.address.toLowerCase(),buyer);
 const sdkKey=PrivateKey.fromStringECDSA(key);
 const client=Client.forTestnet().setOperator(operatorId,sdkKey);
 client.setDefaultMaxTransactionFee(new Hbar(2));
 const wallet=createWalletClient({account,chain,transport:http(rpc,{timeout:30000,retryCount:0})});
 const hashes:string[]=[];
 const auditTransactions:string[]=[];
 let reconciledRefund:bigint|null=null;
 let opened=false,remaining=budget;
 async function send(functionName:string,args:unknown[],value=0n){
  checkpoint='settlement:'+functionName;
  const gasPrice=await h.getGasPrice();
  if(gasPrice>5_000_000_000_000n)throw Error('Gas price exceeds testnet cap');
  await h.simulateContract({address:contract,abi,functionName,args,value,account:account.address} as any);
  const hash=await wallet.writeContract({address:contract,abi,functionName,args,value,gas:350000n,gasPrice,type:'legacy'} as any);
  hashes.push(hash); console.log('Broadcast',functionName,hash);
  const receipt=await h.waitForTransactionReceipt({hash,timeout:90000,confirmations:1});
  assert.equal(receipt.status,'success');
  return receipt;
 }
 async function audit(event:string,fields:Record<string,unknown>){
  checkpoint='audit:'+event;
  const message=json({schema:'sourcezero.audit.v1',kind,taskId:id,contract,event,...(requestNumber===null?{}:{requestNumber}),...fields});
  assert.ok(Buffer.byteLength(message)<=1024,'Audit message exceeds single message limit');
  const response=await new TopicMessageSubmitTransaction().setTopicId(identity.auditTopic).setMessage(message).setMaxTransactionFee(new Hbar(2)).execute(client);
  assert.equal((await response.getReceipt(client)).status.toString(),'SUCCESS');
  auditTransactions.push(response.transactionId.toString());
  console.log('HCS',event,response.transactionId.toString());
 }
 try{
  const open=await send('openTask',[id],tinybarsToWeibars(budget));opened=true;
  await audit('task-opened',{txHash:open.transactionHash,budgetTinybars:budget,model:result.model});
  if(payment)await audit('customer-payment-verified',{paymentTransactionId:payment.transactionId,payer:payment.payer,receivedTinybars:payment.receivedTinybars,status:'received-not-yet-earned'});
  for(const d of accepted){
   const o=offers.find(o=>o.id===d.id)!;
   const p=providers.get(o.signed.receipt.providerId)!;
   const q=prepareQuote(o.signed,{providerId:p.name,publicKey:p.publicKey,evmAddress:p.evmAddress},scope);
   assert.ok(q.amount<=remaining);
   const raw=keccak256(encodeAbiParameters([{type:'bytes32'},{type:'uint256'},{type:'address'},{type:'address'},{type:'bytes32'},{type:'bytes32'},{type:'bytes32'},{type:'address'},{type:'uint256'},{type:'bytes32'},{type:'uint256'}],[keccak256(toHex('SourceZeroSettlement/quote/v1')),296n,contract,account.address,q.taskId,q.sourceId,q.receiptHash,q.provider,q.amount,q.nonce,q.expiresAt]));
   assert.equal(await h.readContract({address:contract,abi,functionName:'quoteDigest',args:[account.address,q]}),hashMessage({raw}));
   const sig=parseSignature(await signers.get(p.name)!.signMessage({message:{raw}}));
   const receipt=await send('settle',[q,27+Number(sig.yParity),sig.r,sig.s]);
   const match=receipt.logs.some(log=>{try{if(log.address.toLowerCase()!==contract.toLowerCase())return false;const e=decodeEventLog({abi,data:log.data,topics:log.topics});return e.eventName==='SourcePaid'&&e.args.taskId===id&&e.args.sourceId===q.sourceId&&e.args.provider.toLowerCase()===q.provider.toLowerCase()&&e.args.amount===q.amount&&e.args.receiptHash===q.receiptHash;}catch{return false;}});
   assert.ok(match,'Missing matching SourcePaid event');
   remaining-=q.amount;
   await audit('provider-paid',{txHash:receipt.transactionHash,provider:p.name,providerAddress:q.provider,sourceId:q.sourceId,receiptHash:q.receiptHash,amountTinybars:q.amount});
  }
  for(const d of plan.decisions.filter(d=>d.status==='duplicate-source'))await audit('duplicate-not-paid',{offerId:d.id,reason:d.status});
 }finally{
  try{if(opened){const close=await send('closeTask',[id]);for(const log of close.logs){try{if(log.address.toLowerCase()!==contract.toLowerCase())continue;const e=decodeEventLog({abi,data:log.data,topics:log.topics});if(e.eventName==='TaskClosed'&&e.args.taskId===id&&e.args.agent.toLowerCase()===buyer)reconciledRefund=e.args.refund;}catch{}}assert.equal(reconciledRefund,remaining,'Close event refund does not match expected amount');await audit('task-closed',{txHash:close.transactionHash,expectedRefundTinybars:remaining,contractRefundTinybars:reconciledRefund});}}finally{client.close();}
 }
 console.log('EXECUTION_EVIDENCE',json({...evidence,transactionHashes:hashes,auditTransactions,confirmedPaymentsTinybars:budget-remaining,contractRefundTinybars:reconciledRefund}));
 if(requestNumber!==null)console.log('CUSTOMER_RESULT',json({requestNumber,taskId:id,sources:customerSources,transactionHashes:hashes,auditTransactions,externalRevenueTinybars:'0',...(payment?{payment,receivedTinybars:payment.receivedTinybars,paymentStatus:'settled-awaiting-customer-delivery'}:{})}));
}
try{await main();}catch{console.error('FAILED_CHECKPOINT',checkpoint);console.error('Live agent checkpoint failed. Review public PLAN/Broadcast/HCS checkpoints before retrying; a broadcast transaction may already have executed. No automatic retry.');process.exitCode=1;}
