import {generateKeyPairSync,randomBytes} from 'node:crypto';

const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const {x,y}=publicKey.export({format:'jwk'});
const publicVapid=Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url');
process.stdout.write([
  'LAB_PAIR_KEY='+randomBytes(36).toString('base64url'),
  'VAPID_PRIVATE_JWK='+JSON.stringify(privateKey.export({format:'jwk'})),
  'VAPID_PUBLIC_KEY='+publicVapid
].join('\n')+'\n');
