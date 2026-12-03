import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync, existsSync} from 'node:fs';
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';
import {verifyMessage} from 'viem';
import {providerMessage,type ProviderClaim} from '../src/identity/provider.ts';
const secretFile='.env.providers.json';
if(existsSync(secretFile)) throw Error('Provider keys already exist. Do not regenerate or overwrite published identities.');
const secrets:Record<string,unknown>={};
const publicRecords:Record<string,Record<string,string>>={};
for(const role of ['research','data'] as const){
 const name=role+'.sourcezero.eth';
 const evmKey=generatePrivateKey(), account=privateKeyToAccount(evmKey);
 const ed=generateKeyPairSync('ed25519');
 const receiptKey=ed.publicKey.export({format:'der',type:'spki'}).toString('base64');
 const claim:ProviderClaim={name,address:account.address.toLowerCase(),receiptKey,role};
 const message=providerMessage(claim);
 const proof=await account.signMessage({message});
 if(!await verifyMessage({address:account.address,message,signature:proof}))throw Error('Generated proof failed verification');
 secrets[name]={evmPrivateKey:evmKey,receiptPrivateKey:ed.privateKey.export({format:'pem',type:'pkcs8'}).toString()};
 publicRecords[name]={'sourcezero.provider-address':claim.address,'sourcezero.provider-key':receiptKey,'sourcezero.provider-proof':proof,'sourcezero.provider-role':role};
}
writeFileSync(secretFile,JSON.stringify(secrets,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify(publicRecords,null,2));
console.log('Only public records are printed. Local testnet-only private keys saved to ignored .env.providers.json; never upload or share that file.');
