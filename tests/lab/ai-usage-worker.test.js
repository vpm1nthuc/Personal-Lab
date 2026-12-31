import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import worker,{ReminderState,normalizeTimes,pushEndpoint,sendPush} from '../../backend/usage-reminders/worker.js';

const origin='https://ai-lab.example';
const endpoint='https://fcm.googleapis.com/fcm/send/test-endpoint-test';
const pair='t'.repeat(48);

test('Worker rejects invalid origin, owner credential and arbitrary endpoints',async()=>{
  const request=(from,key,push=endpoint)=>new Request('https://worker.example/v1/push',{method:'POST',headers:{Origin:from,Authorization:'Bearer '+key},
    body:JSON.stringify({action:'sync',endpoint:push,times:[]})});
  const env={LAB_ORIGIN:origin,LAB_PAIR_KEY:pair};
  assert.equal((await worker.fetch(request('https://other.example',pair),env)).status,404);
  assert.equal((await worker.fetch(request(origin,pair+'X'),env)).status,401);
  assert.equal((await worker.fetch(request(origin,pair,'https://fcm.googleapis.com.evil.test/collect/token'),env)).status,400);
  assert.equal(pushEndpoint('https://web.push.apple.com/x/abcdefghijklmnop')?.hostname,'web.push.apple.com');
  assert.equal(pushEndpoint('https://fcm.googleapis.com@evil.test/long-endpoint'),null);
  assert.equal(pushEndpoint('https://127.0.0.1/long-endpoint'),null);
  const at=Date.now();
  assert.deepEqual(normalizeTimes([at,at,at+300000,at+900000],at),[at,at+900000]);
  assert.throws(()=>normalizeTimes([at+8*86400000],at));
});
test('Worker signs VAPID for the approved audience; no task payload or redirects',async()=>{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const config={VAPID_PRIVATE_JWK:JSON.stringify(privateKey.export({format:'jwk'})),VAPID_SUBJECT:'mailto:owner@example.test'};
  const result=await sendPush(endpoint,config,async (url,options)=>{
    const [,jwt]=/t=([^,]+), k=/.exec(options.headers.Authorization);
    const [header,data,signature]=jwt.split('.');
    assert.equal(url,endpoint);
    assert.equal(options.redirect,'error');
    assert.equal(options.body,undefined);
    assert.equal(JSON.parse(Buffer.from(data,'base64url')).aud,new URL(endpoint).origin);
    assert.equal(verify('SHA256',Buffer.from(header+'.'+data),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64url')),true);
    return new Response(null,{status:201});
  });
  assert.equal(result.ok,true);
});
test('Worker validates writes, prevents replacing the browser, and supports unsubscribe',async()=>{
  const db=new Map();
  const storage={get:k=>db.get(k),put:(k,v)=>db.set(k,v),delete:k=>db.delete(k)};
  const object=new ReminderState({storage},{});
  const env={LAB_ORIGIN:origin,LAB_PAIR_KEY:pair,REMINDERS:{getByName:()=>({fetch:(url,init)=>object.fetch(new Request(url,init))})}};
  const at=Date.now()+150000;
  const send=(action,address=endpoint)=>worker.fetch(new Request('https://worker.example/v1/push',{method:'POST',
    headers:{Origin:origin,Authorization:'Bearer '+pair},body:JSON.stringify({action,endpoint:address,times:[at],task:'private'})}),env);
  assert.equal((await send('sync')).status,200);
  assert.deepEqual(db.get('schedule'),{endpoint,times:[at],lastTest:0});
  assert.equal((await send('sync','https://fcm.googleapis.com/fcm/send/other-device')).status,409);
  assert.equal((await send('remove')).status,200);
  assert.equal(db.has('schedule'),false);
});
