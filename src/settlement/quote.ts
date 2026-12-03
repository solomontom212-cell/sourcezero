import { type KeyObject } from 'node:crypto';
import { canonicalSource, sha256, sourceFingerprint, verifyReceipt, type SignedReceipt } from '../provenance/core.ts';

export type ProviderBinding = { providerId: string; publicKey: KeyObject; evmAddress: string };
export const bytes32 = (text: string): `0x${string}` => `0x${sha256(text)}`;
export const taskHash = (taskId: string) => bytes32(JSON.stringify(['sourcezero/task/v1', taskId]));
export const tinybarsToWeibars = (tinybars: bigint) => {
  if (tinybars < 0n) throw new Error('Negative amount');
  return tinybars * 10_000_000_000n;
};
export function prepareQuote(signed: SignedReceipt, binding: ProviderBinding,
  scope: {buyerId: string; taskId: string}, now = Date.now()) {
  const r = signed.receipt;
  if (r.buyerId !== scope.buyerId || r.taskId !== scope.taskId) throw new Error('Wrong scope');
  if (r.providerId !== binding.providerId || !/^0x[0-9a-fA-F]{40}$/.test(binding.evmAddress)
    || /^0x0{40}$/i.test(binding.evmAddress) || !verifyReceipt(signed,binding.publicKey,now))
    throw new Error('Invalid provider or receipt');
  const expiresAt = BigInt(Math.floor(r.expiresAt / 1000));
  if (expiresAt <= BigInt(Math.floor(now / 1000))) throw new Error('Quote expires too soon');
  return {
    taskId: taskHash(r.taskId),
    sourceId: `0x${sourceFingerprint(r.sourceUrl,r.contentHash)}` as `0x${string}`,
    receiptHash: bytes32(JSON.stringify(['sourcezero/settlement-receipt/v1',r.taskId,
      canonicalSource(r.sourceUrl),r.contentHash,r.providerId,r.buyerId,r.price,r.nonce,r.expiresAt,signed.signature])),
    provider: binding.evmAddress.toLowerCase() as `0x${string}`,
    amount: BigInt(r.price),
    nonce: bytes32(JSON.stringify(['sourcezero/nonce/v1',r.providerId,r.nonce])),
    expiresAt,
  };
}
