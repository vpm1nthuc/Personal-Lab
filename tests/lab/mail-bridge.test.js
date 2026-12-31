import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fetchBridge} from '../../frontend/src/groups/groups.js';
import {groupRule, mergePosts} from '../../frontend/src/groups/group-core.js';

const template=fs.readFileSync(new URL('../../frontend/assets/group-inbox/mail-bridge.gs',import.meta.url),'utf8');
const token='local_test_binding_for_mock_scripts_01';
const demoKey='offline-provider-fixture';
const start=Date.parse('2026-11-21T08:00:00Z');
const group='test.synthetic';
const owner='owner@example.org';
const endpoint='https://script.google.com/macros/s/test/exec';
const text='Đội mình cần tối ưu truy xuất ngữ nghĩa cho tài liệu tiếng Việt.';
const rule={key:group,topic:'Tìm kiếm ngữ nghĩa tiếng Việt',guidance:'Đề xuất phương pháp đánh giá.',threshold:80};

function message(id, changes={}) {
  const post='https://www.facebook.com/groups/'+group+'/posts/'+id+'/';
  const signature='fACEb00k2uHCDKIM';
  const headers={
    'Reply-To':'postref'+id+'ab3852cd45f7@reply.facebook.com',
    'Authentication-Results':'mx.google.com; dkim=pass header.i=@facebookmail.com header.s=notify header.b='+signature+'; dmarc=pass header.from=facebookmail.com',
    'DKIM-Signature':'v=1; d=facebookmail.com; s=notify; h=from:to:reply-to:subject; b='+signature+'EXTRA',...changes.headers
  };
  const html=changes.html??('<blockquote>'+text+'</blockquote><a href="'+post+'">View post</a><p>Reply to this email to comment on this post.</p>');
  const subject=changes.subject??'Bài viết mới trong nhóm ví dụ';
  const sent=[];
  return {
    sent,getSubject:()=>subject,getBody:()=>html,getPlainBody:()=>changes.plain??[subject,text,'View post',post].join('\n'),
    getId:()=>'msg-'+id,getHeader:k=>headers[k]??'',getDate:()=>new Date(changes.at??start+60000),
    isInTrash:()=>changes.trash??false,getThread:()=>({isInSpam:()=>changes.spam??false}),
    getRawContent:()=>['From: Facebook <notice@facebookmail.com>','To: '+owner,'Subject: '+subject,'Reply-To: '+headers['Reply-To'],changes.extraHeader??'','',html].join('\r\n'),
    getFrom:()=>changes.from??'Facebook <notice@facebookmail.com>',
    getTo:()=>changes.to??owner,getCc:()=>changes.cc??'',getBcc:()=>'',
    getReplyTo:()=>headers['Reply-To'],
    reply:body=>{sent.push(body);if(changes.resultUnknown)throw Error('Mailbox acknowledgement unavailable');}
  };
}
function rig() {
  const entries=new Map();
  const props={
    getProperty:k=>entries.get(k)??null,
    setProperty:(k,v)=>{entries.set(k,String(v));return props;},
    setProperties:data=>{for(const [k,v] of Object.entries(data)) entries.set(k,String(v));return props;},
    deleteProperty:k=>{entries.delete(k);return props;},
    getProperties:()=>Object.fromEntries(entries)
  };
  const r={now:start,response:{relevant:true,confidence:88,analysis:'Đúng chủ đề tìm kiếm.',draft:'Bạn đang đo recall@k ở bước truy xuất chưa?',manual_review:false},
    messages:[],digests:[],aiCalls:[],triggers:[],requests:[],owner,unknownDigest:false};
  class Clock extends Date {constructor(...args){super(...(args.length?args:[r.now]));}static now(){return r.now;}}
  const lock={tryLock:()=>true,releaseLock:()=>{},waitLock:()=>{}};
  const gmail={
    search:(query,offset,limit)=>{r.requests.push(query);return r.messages.slice(offset,offset+limit);},
    getMessagesForThreads:threads=>threads.map(msg=>[msg]),getMessageById:id=>r.messages.find(m=>m.getId()===id),
    sendEmail:(...args)=>{r.digests.push(args);if(r.unknownDigest)throw Error('Mail acknowledgement unavailable');}
  };
  const ctx=vm.createContext({
    Date:Clock,GmailApp:gmail,PropertiesService:{getScriptProperties:()=>props},LockService:{getScriptLock:()=>lock},
    Session:{getEffectiveUser:()=>({getEmail:()=>r.owner})},
    ScriptApp:{getProjectTriggers:()=>r.triggers,newTrigger:handler=>({timeBased(){return this;},everyMinutes(n){this.minutes=n;return this;},
      create(){r.triggers.push({minutes:this.minutes,getHandlerFunction:()=>handler});}})},
    Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(_algorithm,value)=>Array.from(createHash('sha256').update(value).digest()),
      base64Encode:bytes=>Buffer.from(bytes).toString('base64'),base64Decode:encoded=>Array.from(Buffer.from(encoded,'base64'),x=>x>127?x-256:x)},
    UrlFetchApp:{fetch:(url,opts)=>{r.aiCalls.push({url,options:opts});return {getResponseCode:()=>r.http??200,getContentText:()=>JSON.stringify({choices:[{message:{content:JSON.stringify(r.response)}}]})};}},
    ContentService:{MimeType:{JSON:'application/json'},createTextOutput:body=>({body,setMimeType(){return this;}})}
  });
  vm.runInContext(template.replace('__LAB_PAIR_KEY__',token),ctx);
  const request=async (_url,opts)=>{
    const result=ctx.doPost({postData:{contents:opts.body}});
    return {ok:true,headers:new Map([['content-type','application/json; charset=utf-8']]),json:async()=>JSON.parse(result.body)};
  };
  r.api=(action,extra={},key=token)=>fetchBridge(endpoint,key,action,extra,request);
  r.configure=(extra={})=>r.api('configure',{provider:'none',groups:[rule],...extra});
  r.configureAI=(extra={})=>r.configure({provider:'openrouter',aiKey:demoKey,...extra});
  r.poll=(elapsed=5*60000)=>{r.now+=elapsed;ctx.pollMailbox_();};
  return Object.assign(r,{ctx,props,entries,install:()=>ctx.installBridge_()});
}
test('Personal receiver pairs once, installs one five-minute trigger and authenticates probe/configure/sync', async()=>{
  const r=rig();
  await assert.rejects(r.api('probe'));
  r.install();r.install();
  assert.deepEqual(r.triggers.map(t=>[t.getHandlerFunction(),t.minutes]),[['pollMailbox_',5]]);
  await assert.rejects(r.api('configure',{provider:'none',groups:[]},'another_private_fixture_key_with_32_chars'));
  const p=await r.api('probe');
  assert.equal(p.installed,true);assert.equal(p.version,1);assert.equal(p.groups,0);assert.equal(p.notifyMatches,false);assert.deepEqual(p.posts,[]);
  const c=await r.configureAI({groups:[{...rule,autoReply:true}],notifyMatches:true});
  assert.equal(c.groups,1);assert.equal(c.rules[0].autoReply,true);assert.equal(c.notifyMatches,true);assert.equal(c.aiReady,true);
  assert.ok(!JSON.stringify(await r.api('sync')).includes(demoKey));
  assert.ok(!JSON.stringify(await r.api('sync')).includes(token));
  await assert.rejects(r.configure({notifyMatches:true}),/OpenRouter/);
  await assert.rejects(r.configure({groups:[{...rule,topic:''}]}),/chủ đề/);
  const groupList=Array.from({length:40},(_,i)=>({...rule,key:group+i}));
  assert.equal((await r.configure({groups:groupList})).groups,40);
  await assert.rejects(r.configure({groups:[...groupList,rule]}),/40/);
  const off=await r.configure({groups:[],notifyMatches:false});assert.equal(off.aiReady,false);assert.equal(off.groups,0);
});
test('Only authenticated new-post notifications with one real link, a selected group and an eligible date enter the inbox', async()=>{
  const r=rig();r.install();await r.configure();
  const withLink=id=>'https://www.facebook.com/groups/'+group+'/posts/'+id+'/';
  const incoming=message(101);
  r.messages=[incoming, incoming, message(102,{headers:{'Authentication-Results':'mx.google.com; dkim=fail; dmarc=fail'}}),
    message(103,{subject:'Minh đã bình luận về bài viết mới trong nhóm'}),
    message(104,{at:start-1}),message(105,{trash:true}),
    message(106,{html:'<a href="'+withLink(107)+'">View post</a>'}),
    message(108,{from:'Someone <someone@example.org>'}),
    message(109,{html:'<a href="https://www.facebook.com/groups/unselected/posts/109/">View post</a>',plain:'Một bài viết trong nhóm khác.'}),
    message(110,{plain:'Bài viết mới trong nhóm\nView post\n'+withLink(110),html:'<a href="'+withLink(110)+'">View post</a>'})];
  r.poll();r.poll();
  const view=await r.api('sync');
  assert.deepEqual(view.posts.map(p=>p.status).sort(),['needs_text','received']);
  assert.equal(view.posts.find(p=>p.status==='received').text,text);
  assert.equal(view.posts.find(p=>p.status==='needs_text').text,'');
  assert.equal(view.lastError,'');assert.ok(view.lastRun);assert.equal(view.posts.every(p=>p.mailId===undefined && p.source==='facebook-email'),true);
  const inbox={groups:[groupRule(rule)],posts:[]};
  assert.equal(mergePosts(inbox,view.posts,'bridge').length,2);
  assert.equal(mergePosts(inbox,view.posts,'bridge').length,0);
  assert.equal(r.ctx.canonicalPost_(withLink(110)+'?comment_id=555'),null);
  assert.equal(r.ctx.canonicalPost_('https://www.facebook.com/groups/'+group+'/?multi_permalinks=110&multi_permalinks=111'),null);
});
test('Eligible provider-invited replies keep the Gmail result distinct from a confirmed Facebook comment, including after overlapping polls',async()=>{
  const r=rig();r.install();await r.configureAI({groups:[{...rule,autoReply:true}]});
  const msg=message(201);r.messages.push(msg);
  r.poll();r.poll();
  const out=await r.api('sync');
  assert.deepEqual(msg.sent,[r.response.draft]);assert.equal(out.posts[0].status,'reply_sent');
  assert.equal(out.posts[0].draft,r.response.draft);assert.equal(r.digests.length,0);
  assert.equal(r.aiCalls.length,1);assert.equal(JSON.parse(r.aiCalls[0].options.payload).model,'openrouter/free');
  const [key,value]=[...r.entries].find(([k])=>k.includes('.post.'));
  r.entries.set(key,JSON.stringify({...JSON.parse(value),status:'reply_uncertain'}));
  assert.equal((await r.api('sync')).posts[0].status,'reply_sent');
});
test('Uncertain delivery remains claimed and is never retried, even when the post cache record is lost',async()=>{
  const r=rig();r.install();await r.configureAI({groups:[{...rule,autoReply:true}]});
  const msg=message(202,{resultUnknown:true});r.messages.push(msg);r.poll();
  assert.equal((await r.api('sync')).posts[0].status,'reply_uncertain');
  const key=[...r.entries.keys()].find(k=>k.includes('.post.'));
  r.entries.delete(key);r.ctx.capture_(r.props,msg,new Map([[group,{...rule,since:start,autoSince:start}]]));r.poll();
  assert.equal(msg.sent.length,1);assert.equal((await r.api('sync')).posts[0].status,'reply_uncertain');
});
test('Missing invitation, unverified routing, a different recipient, copied recipients and spam all stay drafts',async()=>{
  const r=rig();r.install();await r.configureAI({groups:[{...rule,autoReply:true}]});
  const firstURL='https://www.facebook.com/groups/'+group+'/posts/301/';
  const messages=[
    message(301,{html:'<blockquote>'+text+'</blockquote><a href="'+firstURL+'">View post</a>'}),
    message(302,{headers:{'Reply-To':'notification@facebookmail.com'}}),
    message(303,{to:'a-different-user@example.org'}),message(304,{extraHeader:'Reply-To: another@example.org'}),
    message(305,{cc:'shared@example.org'}),message(306,{spam:true}),
    message(307,{headers:{'DKIM-Signature':'v=1; d=facebookmail.com; s=notify; h=from:to:subject; b=fACEb00k2uHCDKIMEXTRA'}})
  ];
  r.messages=messages;r.poll();r.poll();r.poll();
  assert.equal((await r.api('sync')).posts.every(p=>p.status==='ready'),true);
  assert.equal(messages.reduce((sum,m)=>sum+m.sent.length,0),0);
});
test('One optional owner-only digest reports new matches, omits rejected or older posts, and handles an ambiguous send once',async()=>{
  const r=rig();r.install();await r.configureAI();
  r.messages=[message(401)];r.poll();
  assert.equal(r.digests.length,0);
  await r.configureAI({notifyMatches:true});
  r.messages.push(message(402,{at:r.now+20000}),message(403,{at:r.now+25000}));
  r.poll();
  assert.equal(r.digests.length,1);
  const [recipient,subject,body]=r.digests[0];
  assert.equal(recipient,owner);assert.match(subject,/2 bài/);
  assert.match(body,/\/402\//);assert.match(body,/\/403\//);assert.doesNotMatch(body,/\/401\//);
  r.poll();assert.equal(r.digests.length,1);
  r.response={...r.response,confidence:62,draft:''};
  r.messages.push(message(404,{at:r.now+15000}));r.poll();
  assert.equal((await r.api('sync')).posts.find(p=>p.url.endsWith('/404/')).status,'skipped');assert.equal(r.digests.length,1);
  r.response={...r.response,confidence:93,draft:'Bạn đã đánh giá chất lượng trên bộ dữ liệu thực chưa?'};
  r.unknownDigest=true;r.messages.push(message(405,{at:r.now+20000}));r.poll();
  assert.match((await r.api('sync')).lastError,/Chưa xác nhận/);
  r.unknownDigest=false;r.poll();assert.equal(r.digests.length,2);
  await r.configureAI({notifyMatches:false});r.messages.push(message(406,{at:r.now+1000}));r.poll();assert.equal(r.digests.length,2);
});
test('A provider failure schedules retry without sending, while a completed AI review stays a manual draft',async()=>{
  const r=rig();r.install();await r.configureAI({groups:[{...rule,autoReply:true}],notifyMatches:false});
  r.http=429;r.messages=[message(501)];r.poll();
  assert.equal((await r.api('sync')).posts[0].status,'ai_error');
  r.http=200;r.response={...r.response,manual_review:true};r.poll(1000);
  assert.equal(r.aiCalls.length,1);r.poll(12*60000);
  assert.equal((await r.api('sync')).posts[0].status,'review');assert.equal(r.messages[0].sent.length,0);
});

test('Two devices editing the same revision resolve stale writes explicitly without changing rules, AI configuration or notifications',async()=>{
  const r=rig();r.install();
  const deviceOne=await r.api('probe'), deviceTwo=await r.api('probe');
  assert.equal(deviceOne.configRevision,0);assert.equal(deviceTwo.configRevision,0);
  const saved=await r.configureAI({notifyMatches:true,expectedRevision:deviceOne.configRevision});
  assert.equal(saved.configRevision,1);
  const persisted=JSON.stringify(r.props.getProperties());
  await assert.rejects(r.configure({groups:[],expectedRevision:deviceTwo.configRevision}),/Cấu hình đã đổi trên thiết bị khác/);
  assert.equal(JSON.stringify(r.props.getProperties()),persisted);
  const refreshed=await r.api('sync');
  assert.equal(refreshed.configRevision,1);assert.equal(refreshed.aiReady,true);assert.equal(refreshed.notifyMatches,true);
  await assert.rejects(r.configureAI({groups:[{...rule,threshold:150}],expectedRevision:1}),/ngưỡng/);
  assert.equal((await r.api('probe')).configRevision,1);
  const next=await r.configure({groups:[],expectedRevision:refreshed.configRevision});
  assert.equal(next.configRevision,2);assert.equal(next.groups,0);assert.equal(next.notifyMatches,false);
});
