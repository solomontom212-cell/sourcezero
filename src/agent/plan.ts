import { PurchaseGate, verifyReceipt, sourceFingerprint, type SignedReceipt } from '../provenance/core.ts';
import { prepareQuote } from '../settlement/quote.ts';
import type { VerifiedProvider } from '../identity/provider.ts';
export type Offer={id:string; signed:SignedReceipt};
export type Decision={id:string;status:string;reason:string;quote?:ReturnType<typeof prepareQuote>};
// Model rankings are advisory. Every accepted offer must independently pass the deterministic gate.
// A plan is not settlement: execution must revalidate against current on-chain state.
export function planPurchases(offers:readonly Offer[], preferredIds:readonly string[],
 providers:ReadonlyMap<string,VerifiedProvider>, scope:{buyerId:string;taskId:string}, budget:bigint, now=Date.now()) {
  const gate=new PurchaseGate(scope.buyerId,scope.taskId,budget,new Map([...providers].map(([id,p])=>[id,p.publicKey])));
  const byId=new Map<string,Offer>();
  for(const offer of offers){if(!offer.id||byId.has(offer.id)) throw Error('Duplicate or missing offer ID');byId.set(offer.id,offer);}
  const decisions:Decision[]=[];
  const valid=new Map<string,{offer:Offer;quote:ReturnType<typeof prepareQuote>}>();
  for(const offer of offers){
    const r=offer.signed.receipt;
    const p=providers.get(r.providerId);
    try {
      if(!p||p.name!==r.providerId||!verifyReceipt(offer.signed,p.publicKey,now)) throw Error('Unknown provider or invalid signature');
      const quote=prepareQuote(offer.signed,{providerId:p.name,publicKey:p.publicKey,evmAddress:p.evmAddress},scope,now);
      valid.set(offer.id,{offer,quote});
    }catch{decisions.push({id:offer.id,status:'invalid',reason:'Receipt, identity or scope failed validation'});}
  }
  const ordered=[...new Set(preferredIds.filter(id=>valid.has(id)))];
  const selected=new Set(ordered);
  // For each selected exact source, consider cheaper eligible offers first, not just the model's favorite.
  const sourceOrder=[...new Set(ordered.map(id=>valid.get(id)!.quote.sourceId))];
  for(const source of sourceOrder){
    const options=[...valid.values()].filter(v=>v.quote.sourceId===source)
      .sort((a,b)=>a.quote.amount<b.quote.amount?-1:a.quote.amount>b.quote.amount?1:a.offer.id.localeCompare(b.offer.id));
    for(const v of options){
      selected.add(v.offer.id);
      const status=gate.accept(v.offer.signed,now);
      decisions.push({id:v.offer.id,status,reason:status==='accepted'?'Verified unique source within budget':status,
        ...(status==='accepted'?{quote:v.quote}:{})});
    }
  }
  for(const id of valid.keys()) if(!selected.has(id)) decisions.push({id,status:'not-selected',reason:'No model recommendation for this source'});
  return {decisions,budget,remaining:gate.balance,plannedSpend:budget-gate.balance};
}
