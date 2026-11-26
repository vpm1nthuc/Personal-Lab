import {MIN, quiet, scheduleEvents, canDeliver} from './ai-usage-core.js';

export const usagePath = './#/usage?view=notifications';
const globals=globalThis;
export function pushSupport() {
  if (globals.__labTemplate || !globals.isSecureContext || !navigator.serviceWorker || !globals.PushManager || !globals.Notification)
    return 'unsupported';
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1) {
    if (!navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches) return 'home';
  }
  return globals.Notification.permission==='denied'?'denied':'available';
}
export async function registration() {
  if (pushSupport()!=='available') throw Error('Web Push chưa khả dụng trong phiên trình duyệt này.');
  const result=await navigator.serviceWorker.register('./usage-sw.js');
  if (result.active) return result;
  let timeout;
  try {
    return await Promise.race([navigator.serviceWorker.ready,
      new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('Service worker chưa sẵn sàng.')),8000))]);
  } finally {clearTimeout(timeout)}
}
export async function desktopNotice(title,body,url=usagePath) {
  if (globals.Notification?.permission!=='granted' || document.visibilityState!=='visible') return false;
  const href=new URL(url,location.href).href;
  if (pushSupport()==='available') {
    const worker=await registration();
    await worker.showNotification(title,{body,tag:'lab-usage-foreground',data:{url:href}});
  } else {
    const n=new globals.Notification(title,{body,tag:'lab-usage-foreground'});
    n.onclick=()=>{window.focus();location.href=href;n.close()};
  }
  return true;
}
export function planPush(state,now) {
  const horizon=now+7*1440*MIN;
  const planned=scheduleEvents(state,now,horizon).filter(x=>Date.parse(x.due)>=now);
  const known=new Map(state.inbox.map(x=>[x.id,x]));
  const candidates=[...planned.filter(x=>!known.has(x.id)).map(x=>({event:x,at:Date.parse(x.due)}))];
  for(const x of state.inbox){
    const effective=Math.max(Date.parse(x.due)+10*MIN,Date.parse(x.snooze)||0);
    if(effective>now && effective<=horizon && canDeliver(x,state,effective)) candidates.push({event:x,at:effective});
  }
  const next=[];
  for (const {event:x,at:due} of candidates.sort((a,b)=>a.at-b.at||a.event.id.localeCompare(b.event.id))) {
    if (x.taskId && !state.tasks.some(t=>t.id===x.taskId&&t.status!=='DONE')) continue;
    let at=due;
    for(let i=0;i<97&&quiet(at,state.preferences);i++) at+=15*MIN;
    if (quiet(at,state.preferences) || at>horizon || ['near','reset'].includes(x.type)&&!canDeliver(x,state,at)) continue;
    if (next.some(t=>Math.abs(t-at)<state.preferences.cooldown*MIN) ||
        state.inbox.some(n=>n.systemAt&&Math.abs(Date.parse(n.systemAt)-at)<state.preferences.cooldown*MIN)) continue;
    next.push(at);
    if (next.length>=12) break;
  }
  return next;
}

export async function pushAction(action,{url,key,vapid},state,now=Date.now()) {
  let base;
  try {base=new URL(url)} catch {throw Error('Nhập URL HTTPS công khai của Worker.')}
  if (base.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/'||base.port)
    throw Error('Nhập URL gốc HTTPS của Worker.');
  if (!/^[A-Za-z0-9_-]{32,200}$/.test(key)) throw Error('Mã kết nối Worker cần từ 32 ký tự URL-safe.');
  if (action==='sync'&&!/^[A-Za-z0-9_-]{87}$/.test(vapid)) throw Error('Nhập VAPID public key dạng base64url.');
  const reg=await registration();
  let sub=await reg.pushManager.getSubscription();
  if (action==='sync') {
    if (sub?.options.applicationServerKey) {
      const encoded=globals.btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      if (encoded!==vapid) throw Error('Thiết bị đã dùng VAPID key khác. Gỡ đăng ký cũ trước.');
    }
    sub||=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapid});
  }
  if (!sub) throw Error('Chưa có đăng ký Web Push trên thiết bị này.');
  const request={action, endpoint:sub.endpoint};
  if(action==='sync') request.times=planPush(state,now);
  const response=await fetch(new URL('/v1/push',base),{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(request),signal:AbortSignal.timeout(12000),credentials:'omit',redirect:'error'});
  const value=await response.json().catch(()=>null);
  if(!response.ok || !value?.ok) throw Error(value?.error||'Worker chưa xác nhận yêu cầu ('+response.status+').');
  if(action==='remove') await sub.unsubscribe();
  return value;
}

export function appointmentFile(state,now) {
  const times=planPush(state,now);
  const utc=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal AI Lab//Usage Center//VI','CALSCALE:GREGORIAN',
    ...times.flatMap(n=>['BEGIN:VEVENT','UID:lab-usage-'+n+'@local','DTSTAMP:'+utc(now),'DTSTART:'+utc(n),
      'DTEND:'+utc(n+15*MIN),'SUMMARY:Kiểm tra Personal AI Lab',
      'BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY','DESCRIPTION:Kiểm tra Personal AI Lab','END:VALARM','END:VEVENT']),
    'END:VCALENDAR',''
  ].join('\r\n');
}
