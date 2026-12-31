import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultState, readState, writeState, validateBackup} from '../../frontend/src/app/store.js';
import {mergeRepos} from '../../frontend/src/app/core.js';
import {fetchNews, remoteData} from '../../frontend/src/app/api.js';
import {workspacePage} from '../../frontend/src/workspace/workspace.js';
import {incomePage} from '../../frontend/src/income/income.js';

function memoryStorage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    get length() { return items.size; },
    key: index => [...items.keys()][index],
  };
}

test('V3 preserves explicitly empty sources in storage and backups, and populates only missing defaults', () => {
  const state = defaultState();
  state.sources = [];
  const storage = memoryStorage();
  writeState(state, storage);
  assert.deepEqual(readState(storage).sources, []);
  assert.deepEqual(validateBackup({format:'personal-ai-lab-backup',data:state}).sources, []);
  const {sources, groupInbox, ...previous} = state;
  assert.ok(validateBackup(previous).sources.length);
  assert.deepEqual(validateBackup(previous).groupInbox, {groups:[],posts:[]});
});

test('Backup roundtrip validates inbox references and preserves rules, edited drafts and delivery state', () => {
  const state = defaultState();
  const group = {key:'example.lab',name:'Nhóm ví dụ',topic:'Machine learning',threshold:85,autoReply:true};
  const post = {url:'https://www.facebook.com/groups/example.lab/posts/1234/',text:'Bài viết',
    draft:'Nội dung đã sửa',status:'reply_uncertain',edited:true,date:'2026-11-21T09:00:00Z'};
  state.groupInbox = {groups:[group],posts:[post],apiKey:'test-only'};
  const store = memoryStorage();
  writeState(state, store);
  const restored = readState(store);
  assert.equal(restored.groupInbox.groups[0].threshold, 85);
  assert.equal(restored.groupInbox.groups[0].autoReply, true);
  assert.equal(restored.groupInbox.posts[0].edited, true);
  assert.equal(restored.groupInbox.posts[0].draft, post.draft);
  assert.equal(restored.groupInbox.posts[0].status, post.status);
  assert.doesNotMatch(store.getItem('personal-ai-lab-v3'), /test-only/);
  assert.throws(() => validateBackup({...state,groupInbox:{groups:[],posts:[post]}}));
});

test('Reload recovers the most recent usable backup, leaves corrupt originals untouched during a read, and reports total failure', () => {
  const state = defaultState();
  state.notes = 'Bản trước xóa';
  const storage = memoryStorage({'personal-ai-lab-v3':'{',
    'lab-v3-recovery':JSON.stringify(state), 'personal-ai-lab-v2':'{'});
  assert.equal(readState(storage).notes, state.notes);
  assert.equal(storage.getItem('personal-ai-lab-v3'), '{');
  storage.setItem('lab-v3-recovery', '{');
  assert.throws(() => readState(storage));
  storage.setItem('personal-ai-lab-v2', JSON.stringify({version:2,projects:[],notes:'V2'}));
  assert.equal(readState(storage).notes, 'V2');
  assert.equal(readState(memoryStorage()), null);
});

test('Legacy records keep addressable IDs while credentials stay out of migrated archives, exports and storage', () => {
  const source = {schema:1,projects:[],notes:'Ghi chú',apiKey:'test-only',aiSettings:{provider:'test-only'},
    plugins:{secrets:{mock:'test-only'}},
    tasks:[{title:'A',stage:'todo'},{title:'B',stage:'doing'}]};
  const migrated = validateBackup(source);
  assert.equal(migrated.notes, source.notes);
  assert.equal(migrated.legacy.tasks[0].title, 'A');
  assert.equal(new Set(migrated.tasks.map(task => task.id)).size, 2);
  assert.ok(migrated.tasks.every(task => typeof task.id === 'string' && task.id.length > 0));
  assert.doesNotMatch(JSON.stringify(migrated), /test-only/);
  const storage = memoryStorage();
  writeState({...migrated,apiKey:'test-only'}, storage);
  const reloaded = readState(storage);
  assert.deepEqual(reloaded.tasks, migrated.tasks);
  assert.doesNotMatch(storage.getItem('personal-ai-lab-v3'), /test-only/);
  assert.throws(() => validateBackup({...migrated,tasks:[migrated.tasks[0],migrated.tasks[0]]}), /ID/);
  assert.throws(() => validateBackup({...migrated,opportunityNotes:[{title:'Mục không có nội dung'}]}), /Cơ hội/);
});

test('An unsuccessful storage write does not declare a new edit time', () => {
  const state = defaultState();
  state.lastEdited = '2026-01-01';
  assert.throws(() => writeState(state, {setItem() { throw new Error('quota'); }}), /quota/);
  assert.equal(state.lastEdited, '2026-01-01');
});

test('Sync updates metadata without merging independent local projects which share a repository', () => {
  const remote = {id:'gh-7',name:'repo-name',repo:'https://github.com/Thuc/Lab',stars:11,updatedAt:'2026-11-21'};
  const first = {id:'main',name:'Lab chính',repo:'https://github.com/thuc/lab.git',notes:'Tiếp tục A'};
  const second = {id:'sub',name:'Một demo',repo:'https://github.com/thuc/LAB/tree/main/demo',notes:'Tiếp tục B'};
  const local = [first,second,{id:'unrelated',name:'Offline'}];
  const projects = mergeRepos(local,[remote,remote]);
  assert.equal(projects.length, 3);
  assert.deepEqual(projects.map(item => item.id), local.map(item => item.id));
  assert.deepEqual(projects.slice(0,2).map(item => [item.name,item.notes,item.stars]),
    [[first.name,first.notes,11],[second.name,second.notes,11]]);
  assert.equal(projects[1].repo, second.repo);
  assert.equal(first.stars, undefined);
  assert.equal(mergeRepos([], [remote], [second.repo]).length, 0);
  assert.equal(mergeRepos([], [remote,remote]).length, 1);
});

test('A GitHub rename keeps the remote ID, updates the canonical URL and preserves notes', () => {
  const old = {id:'gh-7',name:'Tên trên máy',repo:'https://github.com/owner/before',notes:'Lưu'};
  const remote = {...old,name:'after',repo:'https://github.com/owner/after',notes:'',updatedAt:'2026-11-21'};
  const [updated,...extra] = mergeRepos([old],[remote]);
  assert.equal(extra.length, 0);
  assert.deepEqual([updated.id,updated.repo,updated.name,updated.notes], [old.id,remote.repo,old.name,old.notes]);
});

test('Radar fallback only displays selected sources, including snapshots created before source IDs existed', async t => {
  const sources = [{id:'one',type:'devto',title:'A',url:'https://dev.to/api/articles?tag=ai'},
    {id:'off',type:'devto',enabled:false,title:'B'}, {id:'manual',type:'manual',title:'C'}];
  const articles = [['one','A'],['off','B'],['manual','C'],['removed','D'],[null,'A']].map(([sourceId,source], i) =>
    ({sourceId,source,title:'Story ' + i,url:'https://example.org/' + i}));
  const calls = [];
  t.mock.method(globalThis,'fetch',async url => {
    calls.push(url);
    if (url === './data/news.json') return {ok:true,json:async () => ({items:articles,generatedAt:'2026-11-21'})};
    throw new TypeError('Offline');
  });
  const feed = await fetchNews(sources);
  assert.deepEqual(feed.items.map(item => item.sourceId), ['one','one']);
  assert.equal(feed.sourceStates.one.status, 'error');
  assert.equal(feed.sourceStates.off.status, 'disabled');
  assert.equal(feed.sourceStates.manual.status, 'manual');
  assert.equal(feed.live, false);
  assert.equal(calls.length, 4, 'raw host, its copy, the bundled file and one live source');
  assert.deepEqual((await fetchNews([])).items, []);
  assert.equal(calls.length, 4);
});

test('Snapshot stories show before a slow live source, a fresher snapshot replaces them, and blocked sites are never called', async t => {
  const sources = [{id:'openai',type:'rss',title:'OpenAI',url:'https://openai.com/news/rss.xml'}, {id:'hf',type:'rss',title:'HF',url:'https://huggingface.co/blog/feed.xml'},
    {id:'dev',type:'devto',title:'DEV',url:'https://dev.to/api/articles?tag=ai'}];
  const calls = [], order = [];
  let release, openGate;
  const gate = new Promise(done => {openGate = done;});
  t.mock.method(globalThis,'fetch',async url => {
    calls.push(url);
    if (url === './data/news.json') return {ok:true,json:async () => ({generatedAt:'2026-12-22T09:00:00Z',items:[{sourceId:'openai',title:'Story',url:'https://example.org/a'}]})};
    if (url === remoteData + 'news.json') {await gate;return {ok:true,json:async () => ({generatedAt:'2026-12-23T00:10:00Z',items:[{sourceId:'openai',title:'Newer',url:'https://example.org/b'}]})};}
    await new Promise(done => {release = done;});
    return {ok:true,json:async () => [{title:'Live',url:'https://dev.to/live',published_at:'2026-12-20'}]};
  });
  const feed = await fetchNews(sources, early => {
    order.push(early.items.map(item => item.title).join(), early.sourceStates.openai.status, early.sourceStates.dev.status);
    release();openGate();
  });
  assert.deepEqual(order, ['Story','snapshot','loading']);
  assert.deepEqual(feed.items.map(item => item.title).sort(), ['Live','Newer']);
  assert.equal(feed.snapshotTime, '2026-12-23T00:10:00Z');
  assert.deepEqual([feed.sourceStates.dev.status,feed.sourceStates.hf.status,feed.okSources], ['ok','error',1]);
  assert.equal(calls.length, 3);
});

test('Workspace noise and income category buttons announce their active state on rerender', () => {
  const state = defaultState();
  assert.match(workspacePage(state, {view:'focus',noiseActive:true}), /id="noise-button" aria-pressed="true">White noise: bật/);
  assert.match(workspacePage(state, {view:'focus'}), /id="noise-button" aria-pressed="false">White noise: tắt/);
  assert.match(incomePage(state), /data-action="filterIncome" data-id="Tất cả" aria-pressed="true"/);
  assert.match(incomePage(state), /data-action="filterIncome" data-id="[^"]+" aria-pressed="false"/);
});
