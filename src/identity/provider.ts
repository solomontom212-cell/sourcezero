import { createPublicKey, type KeyObject } from 'node:crypto';
export const providerKeys=['sourcezero.provider-address','sourcezero.provider-key','sourcezero.provider-proof','sourcezero.provider-role'] as const;
export type ProviderRole='research'|'data';
export type ProviderClaim={name:string; address:string; receiptKey:string; role:ProviderRole};
export type VerifiedProvider={name:string; evmAddress:string; publicKey:KeyObject; role:ProviderRole};
export function providerMessage(claim:ProviderClaim):string {
  return JSON.stringify(['sourcezero/provider/v1',11155111,296,claim.name,claim.address.toLowerCase(),claim.receiptKey,claim.role]);
}
export function parseProvider(name:string, values:readonly (string|null)[]):{claim:ProviderClaim;proof:string;publicKey:KeyObject} {
  const [address,receiptKey,proof,role]=values;
  if(!/^[a-z0-9-]+\.sourcezero\.eth$/.test(name)) throw Error('Unsupported provider name');
  if(!address||!/^0x[0-9a-fA-F]{40}$/.test(address)||/^0x0{40}$/i.test(address)) throw Error('Invalid provider address');
  if(!receiptKey||receiptKey.length>128||!/^[A-Za-z0-9+/]+={0,2}$/.test(receiptKey)) throw Error('Invalid receipt key');
  const der=Buffer.from(receiptKey,'base64');
  if(der.toString('base64')!==receiptKey) throw Error('Noncanonical receipt key');
  const publicKey=createPublicKey({key:der,format:'der',type:'spki'});
  if(publicKey.asymmetricKeyType!=='ed25519') throw Error('Expected Ed25519 receipt key');
  if(!proof||!/^0x[0-9a-fA-F]{130}$/.test(proof)) throw Error('Invalid provider proof');
  if(role!=='research'&&role!=='data') throw Error('Invalid provider role');
  return {claim:{name,address:address.toLowerCase(),receiptKey,role},proof,publicKey};
}
export async function resolveProvider(name:string,
 read:(name:string,key:typeof providerKeys[number])=>Promise<string|null>,
 verify:(address:string,message:string,signature:string)=>Promise<boolean>):Promise<VerifiedProvider> {
  const {claim,proof,publicKey}=parseProvider(name,await Promise.all(providerKeys.map(k=>read(name,k))));
  if(!await verify(claim.address,providerMessage(claim),proof)) throw Error('Provider proof does not match payment address');
  return {name,evmAddress:claim.address,publicKey,role:claim.role};
}
