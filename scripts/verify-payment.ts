// Read-only operator tool. Never requests or signs a payment.
import {parseCustomerRequest} from '../src/agent/customer.ts';
import {verifyPayment} from '../src/agent/payment.ts';
const [issue,payer,txId]=process.argv.slice(2);
try{
 if(!issue||!payer||!txId||!/^[1-9][0-9]{0,8}$/.test(issue))throw Error('Usage: node --experimental-strip-types scripts/verify-payment.ts <open request number> <external payer account> <canonical transaction ID>');
 const res=await fetch('https://api.github.com/repos/solomontom212-cell/sourcezero/issues/'+issue,{headers:{Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('GitHub request lookup HTTP '+res.status);
 const row=await res.json();parseCustomerRequest(row,issue);
 const receipt=await verifyPayment({issue,payer,txId,createdAt:row.created_at});
 console.log('PAYMENT_VERIFIED',JSON.stringify({...receipt,customer:row.user?.login,status:'received-not-yet-earned',ownership:'Operator must confirm independent payer; known internal accounts excluded'}));
}catch(e){console.error('Payment verification failed:',e instanceof Error?e.message:'Unknown error');process.exitCode=1;}
