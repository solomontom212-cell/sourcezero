// Testnet-only pilot: verify a native HBAR service payment against a request-specific invoice.
export const revenueAccount='0.0.11699006';
export const pilotPrice=100000000n;
const internal=new Set([revenueAccount,'0.0.11719613','0.0.11719617','0.0.11710351']);
const accountPattern=/^0\.0\.[1-9][0-9]{0,14}$/;
const issuePattern=/^[1-9][0-9]{0,8}$/;
const txPattern=/^(0\.0\.[1-9][0-9]{0,14})-([0-9]{10})-([0-9]{9})$/;
function requireThat(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message);}
function integer(x:unknown):bigint{requireThat(typeof x==='number'&&Number.isSafeInteger(x),'Invalid transfer amount');return BigInt(x);}
export function invoiceMemo(issue:string){requireThat(issuePattern.test(issue),'Invalid request number');return 'sourcezero:request:'+issue;}
export function validatePayment(input:{issue:string,payer:string,txId:string,createdAt:string,record:any}){
 const {issue,payer,txId,createdAt,record:r}=input;
 const memo=invoiceMemo(issue), match=txPattern.exec(txId);
 requireThat(accountPattern.test(payer)&&!internal.has(payer),'Payer must not be a known project-controlled account');
 requireThat(match&&match[1]===payer,'Transaction ID must belong to declared payer');
 requireThat(r&&r.transaction_id===txId&&r.result==='SUCCESS'&&r.name==='CRYPTOTRANSFER'&&r.nonce===0&&!r.scheduled,'Not a successful ordinary native transfer');
 requireThat(typeof r.consensus_timestamp==='string'&&/^\d{10}\.\d{9}$/.test(r.consensus_timestamp),'Missing consensus timestamp');
 const created=Date.parse(createdAt);
 requireThat(Number.isFinite(created)&&Number(r.consensus_timestamp)*1000>=created,'Payment predates request');
 requireThat(typeof r.memo_base64==='string'&&Buffer.from(r.memo_base64,'base64').toString('utf8')===memo,'Invoice memo mismatch');
 requireThat(Array.isArray(r.transfers)&&r.transfers.length>=2,'Missing transfers');
 requireThat(!(r.token_transfers?.length)&&!(r.nft_transfers?.length),'Native HBAR only');
 const sums=new Map<string,bigint>();
 for(const x of r.transfers){requireThat(typeof x.account==='string'&&!x.is_approval,'Invalid or approved transfer');sums.set(x.account,(sums.get(x.account)??0n)+integer(x.amount));}
 const fee=integer(r.charged_tx_fee);
 requireThat(fee>=0n,'Invalid network fee');
 requireThat(sums.get(revenueAccount)===pilotPrice,'Incorrect recipient or price');
 requireThat(sums.get(payer)===-pilotPrice-fee,'Payer debit does not match invoice and fee');
 for(const [id,amount] of sums)requireThat(id===payer||amount>=0n,'Unexpected additional debit');
 requireThat([...sums.values()].reduce((a,b)=>a+b,0n)===0n,'Unbalanced transfer');
 return {issue,payer,transactionId:txId,consensusTimestamp:r.consensus_timestamp,memo,receivedTinybars:pilotPrice.toString(),payerNetworkFeeTinybars:fee.toString(),recipient:revenueAccount};
}
export async function verifyPayment(input:{issue:string,payer:string,txId:string,createdAt:string},request:typeof fetch=fetch){
 requireThat(txPattern.test(input.txId),'Use canonical Hedera transaction ID: 0.0.x-seconds-nanos');
 const res=await request('https://testnet.mirrornode.hedera.com/api/v1/transactions/'+input.txId,{redirect:'error',signal:AbortSignal.timeout(20000)});
 requireThat(res.ok,'Mirror node HTTP '+res.status);
 const body=await res.json();
 requireThat(Array.isArray(body.transactions),'Invalid mirror response');
 const records=body.transactions.filter((r:any)=>r.transaction_id===input.txId&&r.nonce===0&&r.result==='SUCCESS');
 requireThat(records.length===1,'Payment not uniquely confirmed; do not retry payment');
 return validatePayment({...input,record:records[0]});
}
