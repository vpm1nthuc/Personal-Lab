import {normalizeCapCutLink} from './capcut-bridge.js';

export const stages = ['BACKLOG','READY','IN_PROGRESS','TESTING','DONE','BLOCKED','NEEDS_REVIEW','FAILED'];
export const efforts = ['Medium','High','Extra High'];
export const noticeTypes = {
  near:'Sắp đến mốc reset', reset:'Đã đến mốc reset cần xác nhận', review:'Cần nghiệm thu',
  blocker:'Cần quyết định', bug:'Lỗi chưa giải quyết', deadline:'Deadline sắp đến',
  check:'Kiểm tra tiến độ', report:'Báo cáo định kỳ'
};
export const templates = {
  plan:['Claude Opus 5.6','Architecture Planning','Khảo sát hiện trạng. Đề xuất kiến trúc, đánh đổi, mốc triển khai và tiêu chí nghiệm thu. Dừng sau bản kế hoạch.'],
  architecture:['Claude Opus 5.6','Architecture Review','Review kiến trúc theo mức độ nghiêm trọng. Gắn phát hiện với file/luồng, hậu quả và cách kiểm chứng. Dừng sau báo cáo.'],
  implement:['Claude Sonnet 5.6','Implementation','Kiểm tra mã nguồn hiện tại, triển khai phạm vi đã duyệt và chạy các test liên quan.'],
  debug:['Claude Sonnet 5.6','Debugging','Xác nhận triệu chứng từ bằng chứng được cung cấp, xác định nguyên nhân, sửa tối thiểu và kiểm tra hồi quy.'],
  test:['Claude Sonnet 5.6','Testing & Code Review','Rà soát thay đổi và chạy test theo tiêu chí. Liệt kê test đã thực hiện, kết quả và điểm cần người dùng kiểm tra.']
};
export const MIN = 60000;
const DAY = 1440 * MIN;
const priorities = ['Thấp','Bình thường','Cao','Khẩn cấp'];
export const priorityLabels = priorities;
const list = value => Array.isArray(value) ? value : [];
const str = (value, max = 4000) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const id = value => str(value, 160);
const texts = (input, keys, max) => Object.fromEntries(keys.split(' ').map(key => [key,str(input[key],max)]));
const num = (value, fallback, min, max) => value != null && value !== '' && Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Number(value))) : fallback;
const pick = (value, choices, fallback) => choices.includes(value) ? value : fallback;
const stamp = value => {
  const ms = typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
};
const iso = ms => new Date(ms).toISOString();
const clock = (v, fallback) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback;
const keys = ['short','week'];

export function defaultUsage() {
  return {version:1, windows:{short:[],week:[]}, projects:[], tasks:[], sessions:[], inbox:[], preferences:{
    zone:'Asia/Ho_Chi_Minh', shortHours:5, weekHours:168, freshness:120, reserve:15,
    low:20, weeklyFloor:20, high:40, near:60, cooldown:90, quietStart:'22:00',quietEnd:'07:00',
    slotStart:'08:00',slotEnd:'22:00', freeDays:[1,2,3,4,5,6,0], minutes:45, desktop:false,
    enabled:Object.fromEntries(Object.keys(noticeTypes).map(k=>[k,true])), daily:'', weekly:''
  }};
}

function records(value, cap, parse) {
  const result = [];
  const seen = new Set();
  for (const raw of list(value)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = parse(raw);
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
    if (result.length >= cap) break;
  }
  return result;
}

function snapshot(raw) {
  const value = {id:id(raw.id), observed:stamp(raw.observed), reset:stamp(raw.reset),
    remaining:num(raw.remaining,null,0,100), source:pick(raw.source,['manual','copied','estimate'],'manual'),
    // Records saved before the move to Claude carry no provider: they are Codex numbers.
    provider:raw.provider==='claude'?'claude':'codex'};
  return value.remaining != null && value.observed && value.reset && value.observed < value.reset ? value : null;
}

export function normalizeUsage(raw, strict = false) {
  const state = defaultUsage();
  if (raw == null) return state;
  if (typeof raw !== 'object' || raw.version !== 1) {
    if (strict) throw Error('Phiên bản dữ liệu AI Usage chưa được hỗ trợ.');
    return state;
  }
  const p = raw.preferences || {};
  const d = state.preferences;
  try { if (p.zone) { new Intl.DateTimeFormat('en',{timeZone:p.zone}); d.zone=p.zone; } } catch {}
  for (const [key,min,max] of [['shortHours',1,48],['weekHours',24,720],['freshness',5,1440],['reserve',0,90],
    ['low',0,99],['weeklyFloor',0,99],['high',0,100],['near',1,480],['cooldown',5,1440],['minutes',5,600]])
    d[key] = num(p[key],d[key],min,max);
  for (const key of ['quietStart','quietEnd','slotStart','slotEnd','daily','weekly']) d[key]=clock(p[key],d[key]);
  if (Array.isArray(p.freeDays)) d.freeDays=[...new Set(p.freeDays.filter(x=>Number.isInteger(x)&&x>=0&&x<=6))];
  d.desktop=p.desktop===true;
  for (const key of Object.keys(noticeTypes)) d.enabled[key]=p.enabled?.[key]!==false;

  for (const key of keys) state.windows[key]=records(raw.windows?.[key],800,snapshot).sort((a,b)=>b.observed.localeCompare(a.observed));
  state.projects=records(raw.projects,500,a=>({
    id:id(a.id), ...texts(a,'name description repo docs tech objective stage risks next'), due:stamp(a.due),
    milestones:records(a.milestones,150,m=>({id:id(m.id),title:str(m.title,400),due:stamp(m.due),done:m.done===true}))
  }));
  state.tasks=records(raw.tasks,1500,a=>({
    id:id(a.id), projectId:id(a.projectId), parent:id(a.parent), milestone:id(a.milestone),
    ...texts(a,'title objective scope exclusions inputs outputs constraints criteria testing stop evidence result link bug blocker next model'), editedPrompt:str(a.editedPrompt,16000),
    status:pick(a.status,stages,'BACKLOG'), template:pick(a.template,Object.keys(templates),'implement'),
    priority:num(a.priority,1,0,3), minutes:num(a.minutes,30,1,600), expected:num(a.expected,null,0,100),
    value:num(a.value,3,1,5), risk:num(a.risk,2,1,5), effort:pick(a.effort,efforts,'Medium'),
    dependencies:[...new Set(list(a.dependencies).map(id).filter(Boolean))].slice(0,50),
    ...(normalizeCapCutLink(a.capcutBridge) ? {capcutBridge:normalizeCapCutLink(a.capcutBridge)} : {}),
    created:stamp(a.created), updated:stamp(a.updated), due:stamp(a.due), checkAt:stamp(a.checkAt),
    readyAt:stamp(a.readyAt), doneAt:stamp(a.doneAt), started:stamp(a.started), doneModel:str(a.doneModel,100),
    evidenceState:pick(a.evidenceState,['unverified','ai','human','tested'],'unverified'),
    test:pick(a.test,['unknown','pass','fail'],'unknown'), rework:num(a.rework,0,0,10000),
    repeats:num(a.repeats,0,0,10000), humanMinutes:num(a.humanMinutes,null,0,100000),
    activity:list(a.activity).slice(0,100).map(x=>({at:stamp(x?.at),status:pick(x?.status,stages,'BACKLOG'),
      rework:num(x?.rework,0,0,10000),repeats:num(x?.repeats,0,0,10000)})).filter(x=>x.at)
  })).filter(a=>a.title && a.projectId);
  const tasks = new Map(state.tasks.map(task=>[task.id,task]));
  for (const task of state.tasks)
    if(task.status==='DONE'&&!accepted(task))task.status='NEEDS_REVIEW';
  for (const task of state.tasks)
    if(task.status==='READY'&&task.dependencies.some(x=>tasks.get(x)?.status!=='DONE'))task.status='BACKLOG';
  state.sessions=records(raw.sessions,2000,a=>({
    id:id(a.id),taskId:id(a.taskId),projectId:id(a.projectId), ...texts(a,'model result bugs next',3000),
    effort:pick(a.effort,efforts,'Medium'), start:stamp(a.start), end:stamp(a.end), runningSince:stamp(a.runningSince),
    activeMs:num(a.activeMs,0,0,365*DAY), before:normalizePair(a.before),after:normalizePair(a.after),
    test:pick(a.test,['unknown','pass','fail'],'unknown'), humanMinutes:num(a.humanMinutes,null,0,100000)
  })).filter(a=>a.start && (!a.end||a.end>=a.start));
  state.inbox=records(raw.inbox,700,a=>({
    id:id(a.id), type:pick(a.type,Object.keys(noticeTypes),''), taskId:id(a.taskId),projectId:id(a.projectId),
    due:stamp(a.due), seen:stamp(a.seen), snooze:stamp(a.snooze), systemAt:stamp(a.systemAt),
    dismissed:a.dismissed===true
  })).filter(a=>a.type && a.due);
  return state;
}

function normalizePair(raw) {
  return Object.fromEntries(keys.map(k=>[k,raw?.[k] ? snapshot(raw[k]) : null]));
}

const formatterCache = new Map();
function zonedParts(ms, zone) {
  if (!formatterCache.has(zone)) {
    if (formatterCache.size>=20) formatterCache.clear();
    formatterCache.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  }
  return Object.fromEntries(formatterCache.get(zone).formatToParts(ms).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
}
export function dateTimeInput(ms,zone) {
  if (!Number.isFinite(ms)) return '';
  const p=zonedParts(ms,zone), pad=n=>String(n).padStart(2,'0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
export function parseLocal(input,zone) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input||'')) return '';
  const desired=Date.parse(input+'Z');
  if (!Number.isFinite(desired)) return '';
  let guess=desired;
  for (let i=0;i<3;i++) {
    guess+=desired-Date.parse(dateTimeInput(guess,zone)+'Z');
    if (dateTimeInput(guess,zone)===input) return iso(guess);
  }
  return '';
}
function wall(ms,zone) {
  const local=dateTimeInput(ms,zone);
  return {date:local.slice(0,10),time:local.slice(11),day:new Date(local.slice(0,10)+'T00:00Z').getUTCDay()};
}
function between(time,start,end) {
  if (start===end) return false;
  return start<end ? time>=start && time<end : time>=start || time<end;
}
export function quiet(at,p) {
  const {time}=wall(at,p.zone);
  return between(time,p.quietStart,p.quietEnd);
}
export function availableMinutes(at,p) {
  const {date,time,day}=wall(at,p.zone);
  const overnight=p.slotStart>p.slotEnd && time<p.slotEnd;
  if (!p.freeDays.includes(overnight?(day+6)%7:day)) return 0;
  if (p.slotStart===p.slotEnd) return p.minutes;
  if (!between(time,p.slotStart,p.slotEnd)) return 0;
  const endDate=p.slotStart>p.slotEnd&&!overnight ? new Date(Date.parse(date+'T00:00Z')+DAY).toISOString().slice(0,10) : date;
  const end=Date.parse(parseLocal(endDate+'T'+p.slotEnd,p.zone));
  return Number.isFinite(end)?Math.max(0,Math.min(p.minutes,Math.floor((end-at)/MIN))):0;
}
export function windowInfo(state,key,now) {
  const entry=state.windows[key]?.find(x=>x.provider!=='codex' && Date.parse(x.observed)<=now);
  if (!entry) return {status:'UNKNOWN',entry:null,minutes:null};
  const minutes=Math.ceil((Date.parse(entry.reset)-now)/MIN);
  const status=Date.parse(entry.reset)<=now || now-Date.parse(entry.observed)>state.preferences.freshness*MIN ?
    'STALE' : entry.source==='estimate' ? 'ESTIMATE' : 'FRESH';
  return {status,entry,minutes,remaining:status==='FRESH'?entry.remaining:null};
}
export function pairNow(state,now) {
  return Object.fromEntries(keys.map(k=>{const info=windowInfo(state,k,now);return [k,info.status==='FRESH'?info.entry:null]}));
}
export function accepted(task) {
  return ['tested','human'].includes(task.evidenceState) && !!task.evidence && task.test!=='fail' &&
    (task.evidenceState!=='tested'||task.test==='pass');
}
export function requireTransition(task,tasks) {
  const byId=new Map(tasks.map(x=>[x.id,x]));
  if (task.dependencies.some(x=>!byId.has(x))) throw Error('Dependency chưa có trong Workflow.');
  const visited=new Set();
  function reachesSelf(x) {
    if (x===task.id) return true;
    if (visited.has(x)) return false;
    visited.add(x);
    return (byId.get(x)?.dependencies||[]).some(reachesSelf);
  }
  if (task.dependencies.some(reachesSelf)) throw Error('Dependency tạo vòng lặp.');
  if (task.parent) {
    let parent=byId.get(task.parent);
    const parents=new Set([task.id]);
    if (!parent || parent.projectId!==task.projectId) throw Error('Task cha phải thuộc cùng dự án.');
    while (parent) {
      if (parents.has(parent.id)) throw Error('Quan hệ task cha tạo vòng lặp.');
      parents.add(parent.id);
      parent=byId.get(parent.parent);
    }
  }
  if (['READY','IN_PROGRESS','TESTING','DONE'].includes(task.status) && task.dependencies.some(x=>byId.get(x)?.status!=='DONE'))
    throw Error('Hoàn tất dependency trước khi chuyển task vào hàng thực thi.');
  if (task.status==='DONE'&&!accepted(task)) throw Error('DONE cần nghiệm thu có bằng chứng hoặc test pass có bằng chứng.');
  if (task.status==='READY'&&!task.criteria) throw Error('READY cần tiêu chí nghiệm thu cụ thể.');
}
const urgent = (task,now) => task.priority===3 || (task.priority>=2 && task.due && Date.parse(task.due)-now<=DAY);
export const modelFor = task => task.model || templates[task.template]?.[0] || 'Claude Sonnet 5.6';

export function recommend(state,now) {
  const short=windowInfo(state,'short',now), week=windowInfo(state,'week',now), p=state.preferences;
  if (short.status!=='FRESH'||week.status!=='FRESH') return {mode:'confirm',items:[]};
  const minutes=availableMinutes(now,p);
  if (!minutes) return {mode:'schedule',items:[]};
  const lowWeek=week.remaining<=p.weeklyFloor, lowShort=short.remaining<p.low;
  const room=Math.min(short.remaining,week.remaining)-p.reserve;
  const near=!lowWeek && !lowShort && short.remaining>p.high && short.minutes<=p.near;
  const byId=new Map(state.tasks.map(task=>[task.id,task]));
  const items=[];
  for (const task of state.tasks) {
    if (!['READY','IN_PROGRESS','TESTING'].includes(task.status)||!task.criteria||task.blocker||task.dependencies.some(x=>byId.get(x)?.status!=='DONE')) continue;
    if (task.minutes>minutes || short.remaining<=0 || week.remaining<=0 || (lowWeek&&!urgent(task,now))) continue;
    if (lowShort && (task.status==='READY' || ['plan','architecture'].includes(task.template))) continue;
    const allowReserve=lowShort && task.status!=='READY' && ['debug','test'].includes(task.template);
    if (!allowReserve && (room<=0 || task.expected!=null && task.expected>room)) continue;
    if (allowReserve && task.expected!=null && task.expected>Math.min(short.remaining,week.remaining)) continue;
    if (task.expected==null && (near || lowWeek || lowShort)) continue;
    if (near && task.minutes>short.minutes) continue;
    const hours=task.due?(Date.parse(task.due)-now)/(60*MIN):Infinity;
    const score=task.priority*10+task.value*6+Math.max(0,18-Math.max(0,hours)/4)+(task.status==='READY'?4:12)-task.risk*4-(task.expected??15)/2-task.minutes/12;
    items.push({task,model:modelFor(task),score,minutes:task.minutes,usageKnown:task.expected!=null});
  }
  items.sort((a,b)=>b.score-a.score || a.task.id.localeCompare(b.task.id));
  return {mode:lowWeek?'weekly':lowShort?'reserve':near?'near':'normal',items};
}

export function makePrompt(project,task,dependencies=[]) {
  const [model,title,instruction]=templates[task.template];
  const lines=[
    `# ${task.id} · ${task.title}`,
    `Chế độ đề xuất: ${task.model||model} / ${task.effort} · ${title}`, instruction,
    `Dự án: ${project.name}. ${project.objective||project.description||''}`,
    project.repo&&'Repository: '+project.repo, project.docs&&'Tài liệu: '+project.docs, project.tech&&'Công nghệ: '+project.tech,
    task.objective&&task.objective!==task.title&&'Mục tiêu: '+task.objective,
    'Phạm vi: '+(task.scope||'Các file liên quan trực tiếp đến mục tiêu; rà soát trước khi sửa.'),
    'Ngoài phạm vi: '+(task.exclusions||'Không mở rộng tính năng hay đổi kiến trúc ngoài yêu cầu.'),
    task.inputs&&'Đầu vào: '+task.inputs, task.outputs&&'Đầu ra: '+task.outputs,
    task.constraints&&'Ràng buộc: '+task.constraints,
    dependencies.length&&'Dependencies: '+dependencies.map(t=>t.id+' '+t.title+' ('+t.status+')').join('; '),
    task.result&&'Tiến độ đã ghi: '+task.result, task.bug&&'Lỗi đang theo dõi: '+task.bug,
    'Kiểm thử: '+(task.testing||'Chạy test liên quan, ghi lệnh và kết quả thực tế.'),
    task.criteria&&'Nghiệm thu: '+task.criteria,
    'Cập nhật cuối phiên: tóm tắt thay đổi, file/commit, test đã chạy, lỗi còn lại và bước tiếp theo. Gắn nhãn các kiểm tra chưa chạy.',
    'Dừng khi: '+(task.stop||'đạt tiêu chí, hoặc cần quyền, dữ liệu hay quyết định ngoài phạm vi.')
  ];
  return lines.filter(Boolean).join('\n');
}

function eligibleWork(state) {
  const byId=new Map(state.tasks.map(task=>[task.id,task]));
  return state.tasks.filter(t=>['READY','IN_PROGRESS','TESTING'].includes(t.status) && t.criteria && !t.blocker &&
    t.dependencies.every(x=>byId.get(x)?.status==='DONE'));
}

export function scheduleEvents(state,now,horizon = now) {
  const p=state.preferences;
  const result=[];
  const add=(type,key,due,task)=>{
    if (p.enabled[type] && Number.isFinite(due) && due<=horizon && due>=now-7*DAY)
      result.push({id:type+'|'+key,type,taskId:task?.id||'',projectId:task?.projectId||'',due:iso(due)});
  };
  const work=eligibleWork(state);
  const short=windowInfo(state,'short',now);
  const reset=Date.parse(short.entry?.reset||'');
  for(const key of keys){
    const entry=windowInfo(state,key,now).entry;
    const at=Date.parse(entry?.reset||'');
    if(!work.length||!entry||entry.source==='estimate'||at>horizon||now-at>=6*60*MIN)continue;
    const other=windowInfo(state,key==='short'?'week':'short',Math.max(now,at));
    const floor=key==='short'?p.weeklyFloor:p.low;
    if(other.status==='FRESH'&&other.remaining>floor&&at-Date.parse(entry.observed)<=p.freshness*MIN)
      add('reset',key+'|'+entry.reset,at,work[0]);
  }
  if(short.entry && reset>now){
    const nearAt=Math.max(now,reset-p.near*MIN);
    if(nearAt<=horizon){
      const suggestion=recommend(state,nearAt);
      if(suggestion.mode==='near'&&suggestion.items.length)add('near',short.entry.reset,nearAt,suggestion.items[0].task);
    }
  }
  for (const t of state.tasks) {
    if (t.status==='DONE') continue;
    const updated=Date.parse(t.updated||t.created||'');
    if (t.priority>=2 && (t.status==='NEEDS_REVIEW'||t.status==='TESTING')) add('review',t.id+'|'+t.status,updated,t);
    if ((t.status==='BLOCKED'||t.blocker) && t.priority>=2) add('blocker',t.id,updated,t);
    if (t.bug && t.priority>=2) add('bug',t.id+'|'+t.repeats,updated,t);
    if (t.due && t.priority>=1) add('deadline',t.id+'|'+t.due,Date.parse(t.due)-DAY,t);
    if (t.checkAt) add('check',t.id+'|'+t.checkAt,Date.parse(t.checkAt),t);
  }
  for (let day=Date.parse(wall(now,p.zone).date+'T00:00Z')-DAY;day<=Date.parse(wall(horizon,p.zone).date+'T00:00Z');day+=DAY) {
    const date=iso(day).slice(0,10);
    for (const [kind,time] of [['day',p.daily],['week',p.weekly]]) {
      if (!time || kind==='week'&&new Date(day).getUTCDay()!==1) continue;
      const due=Date.parse(parseLocal(date+'T'+time,p.zone));
      const period=reportPeriod(kind==='week'?due-7*DAY:due-DAY,p.zone,kind);
      if (Number.isFinite(due)&&state.sessions.some(s=>s.start>=period.from&&s.start<period.to)) add('report',kind+'|'+date,due);
    }
  }
  return result.sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
export function collectEvents(state,now) {
  const known=new Set(state.inbox.map(x=>x.id));
  return scheduleEvents(state,now).filter(x=>!known.has(x.id));
}
const noticeRanks={blocker:8,review:7,deadline:6,bug:5,near:4,reset:3,check:2,report:1};
export function canDeliver(event,state,now) {
  if (event.dismissed || event.seen || event.systemAt || !state.preferences.enabled[event.type] ||
      Date.parse(event.due)>now || event.snooze&&Date.parse(event.snooze)>now || quiet(now,state.preferences)) return false;
  if (event.type==='near') return recommend(state,now).mode==='near' && recommend(state,now).items.some(x=>x.task.id===event.taskId);
  if (event.type==='reset') {
    const key=event.id.startsWith('reset|week|')?'week':'short';
    const target=windowInfo(state,key,now);
    const other=windowInfo(state,key==='week'?'short':'week',now);
    const floor=key==='week'?state.preferences.low:state.preferences.weeklyFloor;
    return now-Date.parse(event.due)<6*60*MIN&&other.status==='FRESH'&&other.remaining>floor&&
      target.status==='STALE'&&target.entry?.reset===event.due&&eligibleWork(state).some(t=>t.id===event.taskId);
  }
  if (event.taskId) return state.tasks.some(t=>t.id===event.taskId&&t.status!=='DONE');
  return true;
}
export function nextDelivery(state,now) {
  if (state.inbox.some(x=>x.systemAt && now-Date.parse(x.systemAt)<state.preferences.cooldown*MIN)) return null;
  return state.inbox.filter(x=>canDeliver(x,state,now)).sort((a,b)=>noticeRanks[b.type]-noticeRanks[a.type]||a.due.localeCompare(b.due))[0]||null;
}

export function sessionDuration(session,now) {
  return session.activeMs+(session.runningSince?Math.max(0,now-Date.parse(session.runningSince)):0);
}
export function usageDelta(before,after) {
  return before&&after&&before.source!=='estimate'&&after.source!=='estimate'&&before.provider===after.provider&&before.reset===after.reset&&
    before.observed<after.observed&&after.remaining<=before.remaining ? before.remaining-after.remaining:null;
}
export function reportPeriod(now,zone,kind,offset=0) {
  if (!Number.isFinite(now)) return {from:'',to:''};
  const {date,day}=wall(now,zone);
  const base=new Date(date+'T00:00Z');
  if (kind==='week') base.setUTCDate(base.getUTCDate()-(day+6)%7);
  if (kind==='month') base.setUTCDate(1);
  if (offset && kind==='month') base.setUTCMonth(base.getUTCMonth()+offset);
  else if(offset) base.setUTCDate(base.getUTCDate()+offset*(kind==='week'?7:1));
  const from=parseLocal(base.toISOString().slice(0,10)+'T00:00',zone);
  if (kind==='month') base.setUTCMonth(base.getUTCMonth()+1);
  else base.setUTCDate(base.getUTCDate()+(kind==='week'?7:1));
  return {from,to:parseLocal(base.toISOString().slice(0,10)+'T00:00',zone)};
}
export function summarize(state,{from='',to='9999',projectId=''} = {}) {
  const inRange=x=>!!x && x>=from && x<to;
  const tasks=state.tasks.filter(t=>!projectId||t.projectId===projectId);
  const done=tasks.filter(t=>t.status==='DONE'&&inRange(t.doneAt));
  const outcomes=['DONE','TESTING','NEEDS_REVIEW','FAILED'];
  const attempted=tasks.filter(t=>inRange(t.doneAt)||t.activity.some(x=>inRange(x.at)&&outcomes.includes(x.status))||
    !t.activity.length&&inRange(t.updated)&&outcomes.includes(t.status));
  const sessions=state.sessions.filter(s=>inRange(s.start)&&(!projectId||s.projectId===projectId));
  const ended=sessions.filter(s=>s.end);
  function windowTotals(key) {
    const all=ended.map(s=>usageDelta(s.before[key],s.after[key]));
    const known=all.filter(x=>x!=null).length;
    const opening=new Map();
    for (const x of state.windows[key]) {
      if (x.source==='estimate'||!inRange(x.reset)) continue;
      if (!opening.has(x.reset)) opening.set(x.reset,{reset:x.reset,observed:x.observed,remaining:x.remaining});
    }
    return {known,missing:ended.length-known,delta:known?all.reduce((s,x)=>s+(x??0),0):null,
      beforeReset:projectId?[]:[...opening.values()]};
  }
  const models=Object.create(null);
  for (const session of sessions) {
    const name=session.model||'Chưa ghi';
    const row=models[name] || {sessions:0,done:0};
    models[name]=row;
    row.sessions++;
  }
  for(const task of done){
    if(!task.doneModel) continue;
    models[task.doneModel]||={sessions:0,done:0};
    models[task.doneModel].done++;
  }
  const cycle=done.filter(x=>x.readyAt&&x.readyAt<=x.doneAt).map(x=>(Date.parse(x.doneAt)-Date.parse(x.readyAt))/MIN);
  const intervention=sessions.map(s=>s.humanMinutes).filter(x=>x!=null);
  return {from,to,projectId,sessions,done,tasks,ended:ended.length,models,pass:ended.filter(s=>s.test==='pass').length,
    fail:ended.filter(s=>s.test==='fail').length, attempted:attempted.length,
    allDone:tasks.filter(t=>t.status==='DONE').length, avgMinutes:ended.length?Math.round(ended.reduce((s,x)=>s+x.activeMs,0)/ended.length/MIN):null,
    cycleMinutes:cycle.length?Math.round(cycle.reduce((a,b)=>a+b,0)/cycle.length):null,
    humanMinutes:intervention.length?intervention.reduce((a,b)=>a+b,0):null,humanSamples:intervention.length,
    fixes:tasks.reduce((sum,t)=>sum+(t.activity.length?t.activity.filter(x=>inRange(x.at)).reduce((n,x)=>n+x.rework,0):inRange(t.updated)?t.rework:0),0),
    repeats:tasks.reduce((sum,t)=>sum+(t.activity.length?t.activity.filter(x=>inRange(x.at)).reduce((n,x)=>n+x.repeats,0):inRange(t.updated)?t.repeats:0),0),
    short:windowTotals('short'),week:windowTotals('week')};
}
export function csvCell(value) {
  const text=String(value??'');
  const first=[...text.trimStart()].find(c=>c.charCodeAt(0)>31);
  const unsafe=text.startsWith('\t')||text.startsWith('\r')||text.startsWith('\n')||Boolean(first&&'=+@-'.includes(first));
  return '"'+(unsafe?"'"+text:text).replaceAll('"','""')+'"';
}
