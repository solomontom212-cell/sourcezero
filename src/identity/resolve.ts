export const recordKeys = ['sourcezero.chain-id','sourcezero.network','sourcezero.settlement','sourcezero.audit-topic','sourcezero.agent-address'] as const;
export type RecordKey = typeof recordKeys[number];
export type IdentityReader = { address(name:string):Promise<string|null>; text(name:string,key:RecordKey):Promise<string|null> };
function address(value:string|null, label:string):string {
  if (!value || !/^0x[0-9a-fA-F]{40}$/.test(value) || /^0x0{40}$/i.test(value)) throw Error('Invalid or missing '+label);
  return value.toLowerCase();
}
export async function resolveIdentity(name:string, reader:IdentityReader) {
  if (!name.endsWith('.eth')) throw Error('Expected an ENS name');
  const [eth,...values]=await Promise.all([reader.address(name),...recordKeys.map(key=>reader.text(name,key))]);
  const [chainId,network,settlement,auditTopic,agent]=values;
  if(chainId!=='296'||network!=='hedera-testnet') throw Error('Unsupported settlement network');
  if(!auditTopic||!/^0\.0\.[1-9][0-9]*$/.test(auditTopic)) throw Error('Invalid audit topic');
  return {name,ethereumAddress:address(eth,'ENS address'),chainId:296,network,settlement:address(settlement,'settlement'),auditTopic,agentAddress:address(agent,'agent address')};
}
