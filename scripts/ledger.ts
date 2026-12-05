import {verifyPayment} from '../src/agent/payment.ts';
import {taskHash} from '../src/settlement/quote.ts';
// Read-only testnet accounting checkpoint. Does not load keys or broadcast transactions.
const base='https://testnet.mirrornode.hedera.com/api/v1/';
const agent='0.0.11699006', shopperBuyer='0.0.11710351', shopper='0.0.11727234';
const contract='0x81ffc3fd117641ce8320d85b516198df06e98b25', agentEvm='0x45522d397cda2795e0059676b0035b4012c7a407';
const agentLongZero='0x'+BigInt(agent.split('.')[2]).toString(16).padStart(40,'0');
const refs=['0.0.11727236-1796458354-618090525','0.0.11727236-1796458753-229831054'];
const integer=(x:unknown)=>{if(typeof x!=='number'||!Number.isSafeInteger(x))throw Error('Invalid amount');return BigInt(x);};
const json=(x:unknown)=>JSON.stringify(x,(_k,v)=>typeof v==='bigint'?v.toString():v);
async function get(path:string){const r=await fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
const transfer=(r:any,id:string)=>r.transfers.filter((t:any)=>t.account===id).reduce((n:bigint,t:any)=>n+integer(t.amount),0n);
async function main(){
 const entries:any[]=[], unresolved:string[]=[], used=new Set<string>();
 let external=0n, provider=0n, fees=0n, receivedClaims=0n, earned=0n;
 for(const id of refs){
  try{const body=await get('transactions/'+id);const matches=body.transactions.filter((r:any)=>r.transaction_id===id&&r.result==='SUCCESS'&&r.nonce===0);
   if(matches.length!==1)throw Error('Transaction not uniquely confirmed');const r=matches[0];
   if(transfer(r,shopperBuyer)!==-100000000n||transfer(r,shopper)!==100000000n)throw Error('Unexpected transfers');
   external+=100000000n;entries.push({type:'project-external-testing',payer:shopperBuyer,transactionId:id,amountTinybars:'100000000',networkFeePaidBy:r.transaction_id.split('-')[0],networkFeeTinybars:integer(r.charged_tx_fee)});
  }catch(e){unresolved.push(String(e));}
 }
 const agentRecord=await get('accounts/'+agent);
 if(agentRecord.account!==agent||agentRecord.evm_address?.toLowerCase()!==agentEvm||agentRecord.deleted!==false)throw Error('Agent account mapping not verified');
 const data=await get('topics/0.0.11717668/messages?order=desc&limit=100');
 if(!Array.isArray(data.messages))throw Error('Invalid HCS response');
 const groups=new Map<string,any[]>();
 for(const row of data.messages){
  try{const m=JSON.parse(Buffer.from(row.message,'base64').toString('utf8'));
   if(m.schema!=='sourcezero.audit.v1'||m.contract?.toLowerCase()!==contract||!['customer-testnet-request','internal-testnet-fixture'].includes(m.kind)||!/^0x[0-9a-f]{64}$/i.test(m.taskId))continue;
   // Require the HCS message's payer to be the registered agent.
   if(row.payer_account_id!==agent){unresolved.push('Unverified HCS payer at sequence '+row.sequence_number);continue;}
   const list=groups.get(m.taskId)||[];list.push({...m,sequence:row.sequence_number,timestamp:row.consensus_timestamp});groups.set(m.taskId,list);
  }catch{ /* ignore unrelated or malformed messages */ }
 }
 async function feeAt(timestamp:string,kind:string,m?:any){
  if(!/^\d{10}\.\d{9}$/.test(timestamp))throw Error('Invalid consensus timestamp');
  if(used.has(timestamp))return;
  const d=await get('transactions?timestamp='+encodeURIComponent(timestamp));
  const rows=d.transactions.filter((r:any)=>r.consensus_timestamp===timestamp&&r.result==='SUCCESS'&&r.nonce===0);
  if(rows.length!==1)throw Error('Transaction not uniquely confirmed at '+timestamp);
  const r=rows[0],fee=integer(r.charged_tx_fee);if(fee<0n)throw Error('Negative fee');
  const entry:any={type:kind,transactionId:r.transaction_id,amountTinybars:fee,taskId:m?.taskId};
  if(kind==='agent-contract-fee'){
   // The caller has already verified the contract, successful result and agent sender.
   // The relay is the native transaction payer; verify the agent's net debit
   // against the charged fee and task principal recorded in its HCS audit.
   if(r.name!=='ETHEREUMTRANSACTION')throw Error('Unexpected contract transaction type at '+timestamp);
   const tiny=(x:any)=>{if(typeof x!=='string'||!/^\d+$/.test(x))throw Error('Invalid audit principal at '+timestamp);return BigInt(x);};
   let principal=0n;
   if(m.event==='task-opened')principal=-tiny(m.budgetTinybars);
   else if(m.event==='task-closed')principal=tiny(m.contractRefundTinybars??m.expectedRefundTinybars);
   else if(m.event!=='provider-paid')throw Error('Unknown principal movement at '+timestamp);
   const net=transfer(r,agent);
   if(principal-net!==fee)throw Error('Agent debit does not reconcile at '+timestamp+'; principal '+principal+'; net '+net+'; charged fee '+fee);
   Object.assign(entry,{taskId:m.taskId,transactionHash:m.txHash,agentNetTransferTinybars:net,auditPrincipalTinybars:principal,nativeTransactionPayer:r.transaction_id.split('-')[0],verification:'Agent net debit reconciled against charged fee and HCS principal'});
  }else{
   if(r.name!=='CONSENSUSSUBMITMESSAGE'||!r.transaction_id.startsWith(agent+'-'))throw Error('HCS fee payer not verified at '+timestamp);
  }
  fees+=fee;used.add(timestamp);entries.push(entry);
 }
 const seenPayments=new Set<string>(),seenEvm=new Set<string>(),seenCustomer=new Set<string>();
 for(const [taskId,list] of groups){
  if(!list.some(m=>m.event==='task-opened')||!list.some(m=>m.event==='task-closed'))unresolved.push('Incomplete HCS task '+taskId);
  for(const m of list){
   try{await feeAt(m.timestamp,'agent-hcs-fee',m);}catch(e){unresolved.push(String(e));}
   if(m.event==='customer-payment-verified'&&/^\d+$/.test(m.receivedTinybars)&&typeof m.paymentTransactionId==='string'&&!seenCustomer.has(m.paymentTransactionId)){
    seenCustomer.add(m.paymentTransactionId);receivedClaims+=BigInt(m.receivedTinybars);
    entries.push({type:'customer-receipt-claim-not-earned',taskId,transactionId:m.paymentTransactionId,amountTinybars:m.receivedTinybars});
   }
   if(m.event==='provider-paid'&&/^0x[0-9a-f]{64}$/i.test(m.txHash)&&/^\d+$/.test(m.amountTinybars)&&!seenPayments.has(m.txHash.toLowerCase())){
    seenPayments.add(m.txHash.toLowerCase());provider+=BigInt(m.amountTinybars);
    entries.push({type:'agent-provider-payment-audit-claim',taskId,transactionHash:m.txHash,amountTinybars:m.amountTinybars});
   }
   if(/^0x[0-9a-f]{64}$/i.test(m.txHash)&&!seenEvm.has(m.txHash.toLowerCase())){
    seenEvm.add(m.txHash.toLowerCase());
    try{const r=await get('contracts/results/'+m.txHash);
     if(r.hash?.toLowerCase()!==m.txHash.toLowerCase()||![agentEvm,agentLongZero].includes(r.from?.toLowerCase())||r.to?.toLowerCase()!==contract||r.result!=='SUCCESS')throw Error('Contract result identity mismatch '+m.txHash);
     await feeAt(r.timestamp,'agent-contract-fee',m);
    }catch(e){unresolved.push(String(e));}
   }
  }
 }
 // Explicit operator-reviewed delivery record; never treat arbitrary HCS claims as earned.
 const reviewed={issue:'5',payer:'0.0.11729976',txId:'0.0.11729976-1796474650-410861190',createdAt:'2026-12-05T12:24:53Z',delivery:'https://github.com/solomontom212-cell/sourcezero/issues/5#issuecomment-7438764265',ownership:'Operator attests customer independently controlled and funded her testnet account'};
 const taskId=taskHash('sourcezero-customer-issue-'+reviewed.issue);
 let paidTask:any=null;
 try{
  const list=groups.get(taskId)??[];
  const claims=list.filter(m=>m.event==='customer-payment-verified'&&m.paymentTransactionId===reviewed.txId&&m.payer===reviewed.payer&&m.requestNumber===reviewed.issue&&m.receivedTinybars==='100000000');
  if(claims.length!==1||list.filter(m=>m.event==='task-opened').length!==1||list.filter(m=>m.event==='task-closed').length!==1)throw Error('Reviewed paid task missing unique audit checkpoints');
  const receipt=await verifyPayment(reviewed);
  earned=BigInt(receipt.receivedTinybars);
  const taskFees=entries.filter(e=>e.taskId===taskId&&['agent-hcs-fee','agent-contract-fee'].includes(e.type));
  const taskProvider=entries.filter(e=>e.taskId===taskId&&e.type==='agent-provider-payment-audit-claim');
  const tf=taskFees.reduce((n,e)=>n+BigInt(e.amountTinybars),0n),tp=taskProvider.reduce((n,e)=>n+BigInt(e.amountTinybars),0n);
  const complete=taskFees.filter(e=>e.type==='agent-hcs-fee').length===list.length&&taskFees.filter(e=>e.type==='agent-contract-fee').length===4&&taskProvider.length===2&&tp===90000n&&unresolved.length===0;
  if(!complete)unresolved.push('Paid task expense reconciliation incomplete');
  paidTask={taskId,requestNumber:reviewed.issue,receivedTinybars:earned,providerAuditClaimsTinybars:tp,networkFeesTinybars:tf,recordedTaskSurplusTinybars:complete?earned-tp-tf:null,delivery:reviewed.delivery,ownership:reviewed.ownership};
  entries.push({type:'earned-testnet-revenue',taskId,transactionId:receipt.transactionId,amountTinybars:earned,delivery:reviewed.delivery,ownership:reviewed.ownership});
 }catch(e){unresolved.push('Reviewed revenue: '+String(e));}
 console.log('LEDGER',json({network:'hedera:testnet',scope:'Latest 100 HCS messages plus two documented Shopper transfers; excludes unobserved setup and failed transactions',earnedExternalRevenueTinybars:earned,customerReceiptClaimsNotYetEarnedTinybars:receivedClaims>=earned?receivedClaims-earned:0n,paidTask,verifiedExternalTestingCostsTinybars:external,agentProviderPaymentAuditClaimsTinybars:provider,verifiedAgentNetworkFeesTinybars:fees,profitTinybars:null,recordedAgentNetTinybars:unresolved.length===0?earned-provider-fees:null,recordedProjectNetTinybars:unresolved.length===0?earned-provider-fees-external:null,taskCount:groups.size,unresolved,entries}));
 console.log('LEDGER_SUMMARY',json({tasks:groups.size,externalTestingTinybars:external,providerAuditClaimsTinybars:provider,agentFeesTinybars:fees,customerReceiptClaimsTinybars:receivedClaims,earnedExternalRevenueTinybars:earned,paidTask,unresolvedCount:unresolved.length,unresolved}));
}
try{await main();}catch(e){console.error('Ledger checkpoint failed:',e instanceof Error?e.message:String(e));process.exitCode=1;}
