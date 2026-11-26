const MIN=60000;
const allowed=new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','wns2-par02p.notify.windows.com']);
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const enc=new TextEncoder();
const response=(status,result,headers={})=>new Response(JSON.stringify(result),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers
}});

export function pushEndpoint(value){
  if(typeof value!=='string'||value.length>1800)return null;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&!url.search&&
      url.pathname.length>10 && (allowed.has(url.hostname)||url.hostname==='web.push.apple.com'||
      url.hostname.endsWith('.push.apple.com'))?url:null;
  }catch{return null}
}
async function validAuth(authorization,secret){
  if(!/^[\w-]{32,200}$/.test(secret||'')||!authorization?.startsWith('Bearer ')||authorization.length>207)return false;
  const hash=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value)));
  const [have,want]=await Promise.all([hash(authorization.slice(7)),hash(secret)]);
  let difference=0;
  for(let i=0;i<want.length;i++)difference|=want[i]^have[i];
  return difference===0;
}
async function smallJson(request){
  const reader=request.body?.getReader(), decoder=new TextDecoder();
  if(!reader)throw Error('Thiếu nội dung.');
  let bytes=0,json='';
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>4096){await reader.cancel();throw Error('Yêu cầu vượt giới hạn.')}
    json+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(json+decoder.decode());
}
export function normalizeTimes(input,now){
  if(!Array.isArray(input)||input.length>12||
     input.some(x=>!Number.isSafeInteger(x)||x<now-5*MIN||x>now+7*1440*MIN)) throw Error('Lịch phải nằm trong 7 ngày.');
  const result=[];
  for(const at of [...new Set(input)].sort((a,b)=>a-b))
    if(!result.length||at-result.at(-1)>=15*MIN)result.push(at);
  return result;
}
export async function sendPush(endpoint,env,fetcher=fetch,now=Date.now()){
  const url=pushEndpoint(endpoint);
  if(!url)throw Error('Push endpoint không hợp lệ.');
  const secret=JSON.parse(env.VAPID_PRIVATE_JWK);
  const publicKey=b64(Uint8Array.of(4,...decode(secret.x),...decode(secret.y)));
  const subject=new URL(env.VAPID_SUBJECT);
  if(!['https:','mailto:'].includes(subject.protocol))throw Error('VAPID_SUBJECT không hợp lệ.');
  const key=await crypto.subtle.importKey('jwk',secret,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const encoded=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(enc.encode(JSON.stringify({
    aud:url.origin,exp:Math.floor(now/1000)+3600,sub:subject.href
  })));
  const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(encoded));
  const token=encoded+'.'+b64(new Uint8Array(signature));
  return fetcher(url.href,{method:'POST',redirect:'error',headers:{
    Authorization:'vapid t='+token+', k='+publicKey,TTL:'1800',Urgency:'normal'
  },signal:AbortSignal.timeout(8000)});
}
function decode(value){return Uint8Array.from(globalThis.atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin'),url=new URL(request.url);
    if(url.pathname!=='/v1/push'||origin!==env.LAB_ORIGIN||!origin)return response(404,{error:'Không tìm thấy endpoint.'});
    const headers={
      'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin'
    };
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='POST'||!await validAuth(request.headers.get('Authorization'),env.LAB_PAIR_KEY))
      return response(401,{error:'Không xác thực được Worker.'},headers);
    try{
      const parsed=await smallJson(request), url=pushEndpoint(parsed?.endpoint);
      if(!url||!['sync','remove','test'].includes(parsed.action))return response(400,{error:'Yêu cầu không hợp lệ.'},headers);
      const args={action:parsed.action,endpoint:url.href};
      if(parsed.action==='sync')args.times=normalizeTimes(parsed.times,Date.now());
      const result=await env.REMINDERS.getByName('owner').fetch('https://reminders.internal/update',{
        method:'POST',body:JSON.stringify(args)
      });
      return response(result.status,await result.json(),headers);
    }catch{return response(400,{error:'Không thể cập nhật lịch. Kiểm tra dữ liệu hoặc cấu hình Worker.'},headers)}
  },
  async scheduled(_event,env){
    const result=await env.REMINDERS.getByName('owner').fetch('https://reminders.internal/run',{method:'POST'});
    if(!result.ok)throw Error('Không thể chạy lịch nhắc.');
  }
};

export class ReminderState {
  constructor(ctx,env){
    this.storage=ctx.storage;
    this.env=env;
    this.queue=Promise.resolve();
  }
  fetch(request){
    const run=this.queue.then(()=>this.execute(request));
    this.queue=run.catch(()=>{});
    return run;
  }
  async execute(request){
    const now=Date.now(),record=await this.storage.get('schedule');
    if(new URL(request.url).pathname==='/run'){
      const due=record?.times.filter(at=>at<=now)||[];
      if(!due.length)return response(200,{ok:true});
      if(due.every(at=>now-at>90*MIN)){
        await this.storage.put('schedule',{...record,times:record.times.filter(at=>at>now)});
        return response(200,{ok:true});
      }
      let upstream;
      try {upstream=await sendPush(record.endpoint,this.env)} catch {return response(503,{error:'Push service chưa phản hồi.'})}
      if([404,410].includes(upstream.status)){await this.storage.delete('schedule');return response(200,{ok:true})}
      if(!upstream.ok)return response(502,{error:'Push service từ chối yêu cầu.'});
      await this.storage.put('schedule',{...record,times:record.times.filter(at=>at>now)});
      return response(200,{ok:true});
    }
    const args=await request.json();
    if(record&&record.endpoint!==args.endpoint)
      return response(409,{error:'Worker đang gắn thiết bị khác. Gỡ từ thiết bị đó hoặc tạo Worker mới.'});
    if(args.action==='sync'){
      await this.storage.put('schedule',{endpoint:args.endpoint,times:args.times,lastTest:record?.lastTest||0});
      return response(200,{ok:true,scheduled:args.times.length});
    }
    if(!record)return response(409,{error:'Đồng bộ thiết bị trước.'});
    if(args.action==='remove'){
      await this.storage.delete('schedule');return response(200,{ok:true});
    }
    if(now-record.lastTest<MIN)return response(429,{error:'Đợi 1 phút trước khi gửi thử lại.'});
    await this.storage.put('schedule',{...record,lastTest:now});
    try{
      const upstream=await sendPush(record.endpoint,this.env);
      if([404,410].includes(upstream.status))await this.storage.delete('schedule');
      return upstream.ok?response(200,{ok:true}):response(502,{error:'Push service từ chối yêu cầu gửi thử ('+upstream.status+').'});
    }catch{return response(502,{error:'Không gửi được Web Push. Kiểm tra VAPID và endpoint.'})}
  }
}
