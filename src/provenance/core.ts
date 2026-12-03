import { createHash, createPublicKey, sign, verify, type KeyObject } from 'node:crypto';

export type Receipt = {
  taskId: string; sourceUrl: string; contentHash: string;
  providerId: string; buyerId: string; price: string;
  nonce: string; expiresAt: number;
};
export type SignedReceipt = { receipt: Receipt; signature: string };
export const sha256 = (value: string | Uint8Array) =>
  createHash('sha256').update(value).digest('hex');

// Conservative normalization: retain query parameters and trailing paths.
export function canonicalSource(url: string): string {
  const parsed = new URL(url);
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    throw new Error('Invalid source URL');
  parsed.hash = '';
  return parsed.href;
}
export function sourceFingerprint(url: string, contentHash: string): string {
  if (!/^[a-f0-9]{64}$/.test(contentHash)) throw new Error('Invalid content hash');
  return sha256(JSON.stringify(['sourcezero/source/v1', canonicalSource(url), contentHash]));
}
function payload(r: Receipt): Buffer {
  for (const v of [r.taskId,r.providerId,r.buyerId,r.nonce])
    if (typeof v !== 'string' || !v || v.length > 256) throw new Error('Invalid identifier');
  if (typeof r.price !== 'string' || !/^[1-9][0-9]{0,17}$/.test(r.price))
    throw new Error('Invalid price in atomic units');
  if (!Number.isSafeInteger(r.expiresAt)) throw new Error('Invalid expiration');
  return Buffer.from(JSON.stringify(['sourcezero/receipt/v1', r.taskId,
    sourceFingerprint(r.sourceUrl,r.contentHash),r.providerId,r.buyerId,r.price,r.nonce,r.expiresAt]));
}
export function signReceipt(receipt: Receipt, key: KeyObject): SignedReceipt {
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected Ed25519 key');
  return { receipt: {...receipt}, signature: sign(null,payload(receipt),key).toString('hex') };
}
export function verifyReceipt(signed: SignedReceipt, publicKey: KeyObject, now = Date.now()): boolean {
  try {
    const key = publicKey.type === 'public' ? publicKey : createPublicKey(publicKey);
    return key.asymmetricKeyType === 'ed25519' &&
      /^[a-f0-9]{128}$/.test(signed.signature) && signed.receipt.expiresAt > now &&
      verify(null,payload(signed.receipt),key,Buffer.from(signed.signature,'hex'));
  } catch { return false; }
}
// Local prototype only: no transfers, persistence, or distributed concurrency.
export class PurchaseGate {
  private sources = new Set<string>();
  private nonces = new Set<string>();
  private remaining: bigint;
  private providers: ReadonlyMap<string, KeyObject>;
  private readonly buyerId: string;
  private readonly taskId: string;
  constructor(buyerId: string, taskId: string, budget: bigint,
    providers: ReadonlyMap<string, KeyObject>) {
    this.buyerId = buyerId;
    this.taskId = taskId;
    if (budget < 0n) throw new Error('Invalid budget');
    this.remaining = budget;
    this.providers = new Map(providers);
  }
  get balance() { return this.remaining; }
  accept(signed: SignedReceipt, now = Date.now()): string {
    const r = signed.receipt;
    const key = this.providers.get(r.providerId);
    if (!key || !verifyReceipt(signed,key,now)) return 'invalid-receipt';
    if (r.buyerId !== this.buyerId || r.taskId !== this.taskId) return 'wrong-scope';
    const nonce = JSON.stringify([r.providerId,r.nonce]);
    if (this.nonces.has(nonce)) return 'replay';
    const source = sourceFingerprint(r.sourceUrl,r.contentHash);
    if (this.sources.has(source)) return 'duplicate-source';
    const price = BigInt(r.price);
    if (price > this.remaining) return 'over-budget';
    this.sources.add(source); this.nonces.add(nonce); this.remaining -= price;
    return 'accepted';
  }
}
