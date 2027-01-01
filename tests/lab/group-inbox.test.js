import test from 'node:test';
import assert from 'node:assert/strict';
import {groupLink,groupRule,normalizeInbox,mergePosts,bridgeUrl,readAIResult} from '../../frontend/src/groups/group-core.js';
import {fetchBridge} from '../../frontend/src/groups/groups.js';
import {analyzePost} from '../../frontend/src/groups/group-ai.js';
import {bakeHtml,publishableState} from '../../frontend/src/app/portable.js';
import {defaultState,validateBackup} from '../../frontend/src/app/store.js';

const base='https://www.facebook.com/groups/lab.demo/';
const rule=groupRule({key:'lab.demo',name:'Lab',topic:'AI',threshold:80});
const post={url:base+'posts/310/',text:'Bài đăng để kiểm tra',date:'2026-11-21T05:05:40Z'};
const local=()=>({groups:[{...rule}],posts:[]});

test('Normalizes mobile permalinks and single-post query URLs',()=>{
 for(const url of [base+'posts/310/?ref=x',base.replace('www.','m.')+'permalink/310',base+'?multi_permalinks=310'])
   assert.deepEqual(groupLink(url,true),{key:rule.key,id:'lab.demo/310',url:post.url});
 for(const url of ['https://facebook.com.example.net/groups/lab.demo/posts/310/','https://facebook.com@foo.invalid/groups/lab.demo/posts/310/',base+'?multi_permalinks=310,311','https://www.facebook.com/share/p/invalid/'])assert.throws(()=>groupLink(url,true));
 assert.throws(()=>groupLink(post.url,false));
});
test('Manual input deduplicates and rejects a partially invalid batch atomically',()=>{
 const box=local();assert.equal(mergePosts(box,[post,post]).length,1);
 assert.equal(mergePosts(box,[{...post,status:'confirmed',draft:'X'}]).length,0);assert.equal(box.posts[0].status,'received');
 assert.throws(()=>mergePosts(box,[{...post,url:base+'posts/311/'},{...post,url:post.url.replace('lab.demo','another')}]));
 assert.equal(box.posts.length,1);
});
test('Background sync preserves edits and does not downgrade delivery or personal confirmation',()=>{
 const box=local();mergePosts(box,[{...post,status:'ready',draft:'AI'}],'bridge');
 Object.assign(box.posts[0],{edited:true,draft:'Nháp do tôi sửa'});
 mergePosts(box,[{...post,status:'ready',draft:'Nháp cũ'}],'bridge');
 assert.equal(box.posts[0].draft,'Nháp do tôi sửa');
 mergePosts(box,[{...post,status:'reply_uncertain',draft:'Bản qua email'}],'bridge');
 assert.equal(box.posts[0].status,'reply_uncertain');assert.equal(box.posts[0].draft,'Nháp do tôi sửa');
 mergePosts(box,[post],'bridge');assert.equal(box.posts[0].status,'reply_uncertain');
 box.posts[0].status='confirmed';mergePosts(box,[{...post,status:'reply_sent'}],'bridge');assert.equal(box.posts[0].status,'confirmed');
});
test('Archive input cannot overwrite a verified item or restore a dismissed one',()=>{
 const box=local();mergePosts(box,[{...post,status:'ready',draft:'Nháp đã xuất'}],'archive');assert.equal(box.posts[0].source,'imported');
 mergePosts(box,[{...post,status:'ready',draft:'Nháp từ bộ nhận'}],'bridge');
 mergePosts(box,[{...post,status:'reply_sent'}],'archive');assert.equal(box.posts[0].status,'ready');assert.equal(box.posts[0].source,'facebook-email');
 box.dismissed=[box.posts[0].id];box.posts=[];mergePosts(box,[post],'bridge');assert.equal(box.posts.length,0);assert.deepEqual(normalizeInbox(box).dismissed,box.dismissed);
});
test('Pairing validates deployments, response and credential scope',async()=>{
 const endpoint='https://script.google.com/macros/s/TEST-abc/exec',key='t'.repeat(40);
 for(const url of ['https://other.invalid/macros/s/XX/exec',endpoint+'?key=x',endpoint.replace('exec','dev')])assert.throws(()=>bridgeUrl(url));
 let options;
 const data={ok:true,version:1,posts:[]};
 const result=await fetchBridge(endpoint,key,'probe',{},async(_,o)=>{options=o;return new globalThis.Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}})});
 assert.equal(options.credentials,'omit');assert.equal(JSON.parse(options.body).key,key);assert.deepEqual(result,data);
 await assert.rejects(fetchBridge(endpoint,key,'sync',{},async()=>new globalThis.Response('<html>Sign in</html>',{headers:{'Content-Type':'text/html'}})),/JSON/);
});
const answer={relevant:true,confidence:90,manual_review:false,analysis:'Phù hợp',draft:'Nhóm mình cần kinh nghiệm nào?'};
test('Vietnamese draft uses free routing and observes threshold, manual review, quota and schema',async()=>{
 let sent;
 const analyzed=await analyzePost(post,rule,'sample',async(_,o)=>{sent=JSON.parse(o.body);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(answer)}}]})}});
 assert.equal(analyzed.status,'ready');assert.equal(sent.model,'openrouter/free');assert.ok(sent.messages[1].content.includes(post.text));
 assert.equal(readAIResult(JSON.stringify({...answer,confidence:79}),80).draft,'');
 assert.equal(readAIResult(JSON.stringify({...answer,manual_review:true}),80).status,'review');
 assert.throws(()=>readAIResult('invalid',80));assert.throws(()=>readAIResult(JSON.stringify({...answer,confidence:'90'}),80));
 await assert.rejects(analyzePost(post,rule,'sample',async()=>({ok:false,status:429})),/hết lượt/);
});
test('Public HTML excludes local inbox, private projects, credentials and notes',()=>{
 const state=defaultState([{id:'a',name:'Public',category:'Tool',status:'Idea',notes:'PRIVATE',tech:[]},{id:'b',name:'PRIVATE repo',private:true,status:'Idea',tech:[]}]);
 state.notes='PRIVATE notes';state.groupInbox=local();mergePosts(state.groupInbox,[post]);state.aiKey='TOKEN';
 const view=publishableState(state);assert.equal(view.projects.length,1);assert.equal(view.groupInbox.posts.length,0);assert.doesNotMatch(JSON.stringify(view),/PRIVATE|TOKEN/);
 const full=publishableState(state,true);assert.equal(full.notes,state.notes);assert.equal(full.groupInbox.posts.length,1);assert.doesNotMatch(JSON.stringify(full),/TOKEN/);
});
test('Self-baked HTML round-trips markup, Unicode, dollar and replacement tokens',()=>{
 const state=defaultState();state.notes='Thử </script><h1> $& $1 \u2028';
 const html=bakeHtml('<script id="lab-baked-data" type="application/json">null</script>',state);
 const json=html.slice(html.indexOf('>')+1,html.lastIndexOf('</script>'));
 assert.doesNotMatch(json,/<\/script>/);assert.equal(validateBackup(JSON.parse(json)).notes,state.notes);
});
