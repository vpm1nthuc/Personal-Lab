import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN, defaultUsage, normalizeUsage, windowInfo, parseLocal, dateTimeInput, reportPeriod,
  recommend, requireTransition, makePrompt, templates, collectEvents, scheduleEvents,
  nextDelivery, availableMinutes, summarize, usageDelta, sessionDuration, csvCell
} from '../../frontend/src/usage/ai-usage-core.js';
import {planPush,appointmentFile} from '../../frontend/src/usage/ai-usage-push.js';
import {defaultState,validateBackup,readState,writeState,backupSnapshot,storageKey} from '../../frontend/src/app/store.js';
import {publishableState,bakeHtml} from '../../frontend/src/app/portable.js';

const now=Date.parse('2026-11-23T03:00:00Z');
const iso=n=>new Date(n).toISOString();
const snap=(key,pct,reset,observed=now,source='manual')=>({id:key,remaining:pct,observed:iso(observed),reset:iso(reset),source});
const task=(more={})=>({id:'T1',projectId:'P', title:'Fix router',criteria:'Tests pass',status:'READY',expected:8,minutes:15,
  priority:2,risk:2,value:4,template:'implement',effort:'Medium',dependencies:[],created:iso(now-10*MIN),updated:iso(now),...more});
function seed(){
  const s=defaultUsage();
  s.windows.short=[snap('s',65,now+45*MIN)];
  s.windows.week=[snap('w',70,now+3*1440*MIN)];
  s.tasks=[task()];
  return s;
}

test('Qua giờ reset không tự điền lại quota, xét độ mới từng cửa sổ',()=>{
  const s=seed(), at=now+45*MIN;
  assert.equal(windowInfo(s,'short',at-1).status,'FRESH');
  assert.equal(windowInfo(s,'short',at).status,'STALE');
  assert.equal(windowInfo(s,'short',at).remaining,null);
  assert.equal(windowInfo(s,'week',at).status,'FRESH');
  assert.equal(recommend(s,at).mode,'confirm');
  assert.equal(collectEvents(s,at)[0].type,'reset');
});
test('Số liệu Codex cũ được giữ nhưng không bị tính là hạn mức Claude',()=>{
  const old=normalizeUsage(JSON.parse(JSON.stringify(seed())),true);
  assert.equal(old.windows.short.length,1);
  assert.equal(old.windows.short[0].remaining,65);
  assert.equal(windowInfo(old,'short',now).status,'UNKNOWN');
  assert.equal(recommend(old,now).mode,'confirm');
  old.windows.short.unshift({...snap('c',40,now+45*MIN),provider:'claude'});
  const next=normalizeUsage(JSON.parse(JSON.stringify(old)),true);
  assert.deepEqual([windowInfo(next,'short',now).remaining,next.windows.short.length],[40,2]);
  const [claude,codex]=[next.windows.short.find(x=>x.provider==='claude'),next.windows.short.find(x=>x.provider==='codex')];
  assert.equal(usageDelta({...codex,remaining:65},{...claude,observed:iso(now+MIN)}),null);
});

test('Usage inconnu, ancien ou estimé: aucune relance de consommation',()=>{
  const s=defaultUsage();
  s.tasks=[task()];
  assert.equal(recommend(s,now).mode,'confirm');
  assert.deepEqual(collectEvents(s,now),[]);
  const ready=seed();
  ready.windows.short[0].source='estimate';
  assert.equal(windowInfo(ready,'short',now).status,'ESTIMATE');
  assert.equal(recommend(ready,now).items.length,0);
  assert.equal(collectEvents(ready,now+50*MIN).some(n=>n.type==='reset'),false);
  ready.windows.short=[snap('s',55,now+30*MIN,now-180*MIN)];
  assert.equal(windowInfo(ready,'short',now).status,'STALE');
  assert.equal(planPush(ready,now).length,0);
});
test('Hạn mức tuần thấp giới hạn ưu tiên và giữ dự phòng',()=>{
  const s=seed();
  s.windows.week[0].remaining=19;
  assert.equal(recommend(s,now).mode,'weekly');
  assert.equal(recommend(s,now).items.length,0);
  s.tasks[0].priority=3;
  s.tasks[0].expected=3;
  assert.equal(recommend(s,now).items[0].task.id,'T1');
  s.windows.week[0].remaining=60;
  s.windows.short[0].remaining=12;
  assert.equal(recommend(s,now).items.length,0);
  Object.assign(s.tasks[0],{status:'TESTING',template:'test'});
  assert.equal(recommend(s,now).items[0].task.id,'T1');
});
test('Chấm điểm theo dependencies, giờ rảnh, ưu tiên và dự trù',()=>{
  const s=seed();
  s.tasks.push(task({id:'large',priority:3,minutes:95}),task({id:'blocked',status:'BLOCKED',priority:3}),
    task({id:'requires',dependencies:['blocked'],priority:3}),task({id:'high',priority:3,value:5}),
    task({id:'cost',expected:53,priority:3}),task({id:'unknown',expected:null,priority:3}));
  assert.deepEqual(recommend(s,now).items.map(x=>x.task.id),['high','T1']);
  s.preferences.freeDays=[];
  assert.equal(recommend(s,now).mode,'schedule');
});
test('Quy đổi UTC, qua ngày giờ Việt Nam và khe giờ DST không tồn tại',()=>{
  assert.equal(parseLocal('2026-11-23T07:00','Asia/Ho_Chi_Minh'),'2026-11-23T00:00:00.000Z');
  assert.equal(dateTimeInput(now,'Asia/Ho_Chi_Minh'),'2026-11-23T10:00');
  assert.equal(parseLocal('2026-03-08T02:30','America/New_York'),'');
  assert.equal(reportPeriod(Date.parse('2026-12-01T03:00Z'),'America/New_York','month',-1).from,'2026-10-01T04:00:00.000Z');
  assert.equal(reportPeriod(now,'Asia/Ho_Chi_Minh','week').from,'2026-11-22T17:00:00.000Z');
  const p={...defaultUsage().preferences,slotStart:'19:00',slotEnd:'01:00',freeDays:[0],minutes:60};
  assert.equal(availableMinutes(Date.parse('2026-11-22T17:30Z'),p),30);
});
test('Trạng thái cần dependency hợp lệ, kết quả AI không được tính DONE',()=>{
  const t=task(), dep=task({id:'D',status:'BLOCKED'});
  assert.throws(()=>requireTransition({...t,dependencies:['D']},[dep,t]),/dependency/i);
  assert.throws(()=>requireTransition({...t,dependencies:['D']},[{...dep,dependencies:['T1']},t]),/vòng lặp/i);
  assert.throws(()=>requireTransition({...t,status:'DONE',evidenceState:'ai',evidence:'AI says yes'},[t]),/bằng chứng/i);
  assert.throws(()=>requireTransition({...t,criteria:''},[t]),/tiêu chí/i);
  requireTransition({...t,status:'DONE',test:'pass',evidence:'node --test',evidenceState:'tested'},[t]);
});
test('Mẫu prompt giữ context tối thiểu và hoạt động cho cả năm nhóm',()=>{
  const p={name:'Lab',repo:'https://github.com/x/y',docs:'https://example.org/docs',tech:'JavaScript',notes:'PRIVATE UNRELATED'};
  for(const template of Object.keys(templates)){
    const prompt=makePrompt(p,task({template,scope:'src/',stop:'Stop when blocked',inputs:'JSON',outputs:'HTML'}),[task({id:'DEP',status:'DONE'})]);
    for(const field of ['T1','src/','DEP','JSON','HTML','Stop when blocked',templates[template][0]])assert.ok(prompt.includes(field),field);
    assert.ok(!prompt.includes('PRIVATE UNRELATED'));
  }
});
test('Scheduler không lặp, hẹn lại, giờ yên tĩnh và chọn một sự kiện',()=>{
  const s=seed();
  s.tasks.push(task({id:'T2',status:'BLOCKED',priority:3,blocker:'Need owner',checkAt:iso(now)}));
  s.inbox=collectEvents(s,now);
  assert.equal(s.inbox.some(x=>x.type==='near'),true);
  assert.equal(collectEvents(s,now+MIN).length,0);
  const first=nextDelivery(s,now);
  assert.equal(first.type,'blocker');
  first.systemAt=iso(now);
  assert.equal(nextDelivery(s,now),null);
  first.systemAt='';first.snooze=iso(now+15*MIN);
  assert.notEqual(nextDelivery(s,now)?.type,'blocker');
  s.preferences.quietStart='09:00';s.preferences.quietEnd='11:00';
  assert.equal(nextDelivery(s,now),null);
  s.preferences.enabled.near=false;
  assert.ok(!scheduleEvents(s,now).some(x=>x.type==='near'));
});
test('Nhắc khi đóng trang chỉ lên lịch bằng mốc hợp lệ và không gửi nội dung',()=>{
  const s=seed();
  s.tasks=[task({checkAt:iso(now+300*MIN),due:iso(now+2*1440*MIN),title:'UNIQUE PRIVATE TASK'})];
  const planned=planPush(s,now);
  const output=appointmentFile(s,now);
  assert.ok(planned.includes(now+300*MIN));
  assert.ok(!planned.includes(now+45*MIN)||planned.length<=12);
  assert.ok(output.includes('BEGIN:VALARM'));
  assert.ok(!output.includes('UNIQUE PRIVATE TASK'));
  const expired=seed();
  expired.tasks=[];
  assert.deepEqual(planPush(expired,now),[]);
  assert.deepEqual(collectEvents(expired,now+45*MIN),[]);
});
test('Báo cáo chỉ chênh lệch snapshot cùng cửa sổ, có mẫu thiếu và thời lượng',()=>{
  const before=snap('before',71,now+20*MIN,now), after=snap('after',53,now+20*MIN,now+12*MIN);
  assert.equal(usageDelta(before,after),18);
  assert.equal(usageDelta(before,{...after,reset:iso(now+25*MIN)}),null);
  assert.equal(usageDelta(before,{...after,source:'estimate'}),null);
  const usage=normalizeUsage({...seed(),sessions:[{id:'s1',model:'__proto__',projectId:'P',taskId:'T1',start:iso(now),
    end:iso(now+12*MIN),activeMs:12*MIN,before:{short:before},after:{short:after},humanMinutes:3,test:'pass'}]});
  const report=summarize(usage,{...reportPeriod(now,'Asia/Ho_Chi_Minh','day'),projectId:'P'});
  assert.equal(report.avgMinutes,12);
  assert.equal(report.short.delta,18);
  assert.equal(report.week.delta,null);
  assert.equal(report.week.missing,1);
  assert.equal(report.models.__proto__.sessions,1);
  assert.equal(sessionDuration({activeMs:5*MIN,runningSince:''},now),5*MIN);
  assert.equal(csvCell(' =x()'),`"' =x()"`);
});
test('Backup cũ đọc được, snapshot cá nhân giữ trạng thái, xuất công khai loại dữ liệu riêng',()=>{
  const legacy=defaultState([]);
  delete legacy.aiUsage;
  legacy.notes='preserved-v3';
  const mem=new Map([[storageKey,JSON.stringify(legacy)]]);
  const storage={getItem:key=>mem.get(key)??null,setItem:(key,v)=>mem.set(key,v)};
  const next=readState(storage);
  assert.equal(next.notes,'preserved-v3');
  assert.deepEqual(next.aiUsage,defaultUsage());
  next.aiUsage=seed();
  next.aiUsage.tasks[0].editedPrompt='private </script> prompt';
  next.aiUsage.pairKey='fake secret';
  next.aiUsage.sessions=[{id:'s',projectId:'P',taskId:'T1',start:iso(now),runningSince:iso(now),activeMs:0}];
  writeState(next,storage);
  const snapshot=backupSnapshot(readState(storage),now+2*MIN);
  assert.equal(snapshot.aiUsage.sessions[0].activeMs,2*MIN);
  assert.equal(snapshot.aiUsage.sessions[0].runningSince,'');
  assert.deepEqual(validateBackup({format:'personal-ai-lab-backup',data:snapshot}).aiUsage,snapshot.aiUsage);
  assert.equal(Object.hasOwn(snapshot.aiUsage,'pairKey'),false);
  const publicData=publishableState(next);
  assert.deepEqual(publicData.aiUsage,defaultUsage());
  assert.ok(!bakeHtml('<script id="lab-baked-data" type="application/json">null</script>',snapshot).includes('private </script>'));
});
