import assert from 'node:assert/strict';
import {test} from 'node:test';
import {defaultUsage,normalizeUsage} from '../../frontend/src/usage/ai-usage-core.js';
import {defaultState,validateBackup} from '../../frontend/src/app/store.js';
import {parseCapCutExport,planCapCutImport} from '../../frontend/src/usage/capcut-bridge.js';
import {capcutAddress} from '../../frontend/src/usage/capcut-ui.js';

const date = '2026-11-27T02:00:00.000Z';
const later = '2026-11-28T02:00:00.000Z';
const task = (key, extra = {}) => ({
  externalKey:'capcut:' + key, title:key, detail:'Đối chiếu nguồn', priority:'P1',
  acceptance:'Có căn cứ để rà soát', dependencyKeys:[], updatedAt:date, ...extra
});
const payload = (...tasks) => JSON.stringify({schemaVersion:1,source:'capcut-engine',generatedAt:later,tasks});
const importPlan = (state, tasks, selected) => planCapCutImport(state,parseCapCutExport(payload(...tasks)),selected);

test('CapCut bridge creates BACKLOG once and retains its mapping through a Lab backup', () => {
  const state = defaultState();
  const first = task('coverage:2026-11-23');
  const imported = importPlan(state.aiUsage,[first]);
  assert.equal(imported.changed,1);
  assert.equal(state.aiUsage.tasks.length,0);
  const reloaded = validateBackup({...state,aiUsage:imported.usage});
  const [current] = reloaded.aiUsage.tasks;
  assert.equal(current.status,'BACKLOG');
  assert.equal(current.projectId,'capcut-revenue-engine');
  assert.equal(current.capcutBridge.key,first.externalKey);
  const replay = importPlan(reloaded.aiUsage,[first]);
  assert.equal(replay.changed,0);
  assert.equal(replay.plan[0].status,'same');
  assert.equal(replay.usage.tasks[0].id,current.id);
});

test('A newer CapCut task keeps Lab-owned fields and also preserves a locally edited title', () => {
  const first = task('review');
  let usage = normalizeUsage(importPlan(defaultUsage(),[first]).usage);
  const id = usage.tasks[0].id;
  usage.tasks[0] = {...usage.tasks[0],title:'Tiêu đề sửa tại Lab',status:'IN_PROGRESS',
    result:'Kết quả đã ghi',editedPrompt:'Ghi chú riêng',dependencies:['local-id']};
  const updated = task('review',{title:'Tiêu đề nguồn mới',detail:'Mô tả mới',priority:'P0',updatedAt:later,dependencyKeys:['capcut:other']});
  const result = importPlan(usage,[updated]);
  assert.equal(result.changed,1);
  assert.deepEqual(result.plan[0].preserved,['title','dependencies']);
  const entry = normalizeUsage(result.usage).tasks[0];
  assert.equal(entry.id,id);
  assert.equal(entry.title,'Tiêu đề sửa tại Lab');
  assert.equal(entry.status,'IN_PROGRESS');
  assert.equal(entry.result,'Kết quả đã ghi');
  assert.equal(entry.editedPrompt,'Ghi chú riêng');
  assert.deepEqual(entry.dependencies,['local-id']);
  assert.equal(entry.objective,'Mô tả mới');
  assert.equal(entry.priority,3);
  assert.equal(importPlan(result.usage,[first]).plan[0].status,'older');
  assert.equal(importPlan(result.usage,[{...updated,detail:'Cùng revision khác dữ liệu'}]).plan[0].status,'blocked');
});

test('Dependency resolution is atomic for selected rows, catches cycles, and can reuse a previously imported task', () => {
  const root = task('parent');
  const child = task('child',{dependencyKeys:[root.externalKey]});
  const empty = defaultUsage();
  const invalid = importPlan(empty,[root,child],[child.externalKey]);
  assert.equal(invalid.changed,0);
  assert.match(invalid.plan[1].message,/Thiếu tác vụ phụ thuộc/);
  const both = importPlan(empty,[child,root]);
  const [a,b] = both.usage.tasks;
  assert.deepEqual(a.dependencies,[b.id]);
  const existing = importPlan(empty,[root]).usage;
  assert.deepEqual(importPlan(existing,[child]).usage.tasks[1].dependencies,[existing.tasks[0].id]);
  const cycle = importPlan(empty,[child,{...root,dependencyKeys:[child.externalKey]}]);
  assert.equal(cycle.changed,0);
  assert.match(cycle.plan[0].message,/vòng lặp/);
});

test('The bridge rejects other backup formats, unknown fields, duplicate keys and oversized payloads', () => {
  assert.throws(()=>parseCapCutExport(JSON.stringify(defaultState())),/tác vụ CapCut/);
  assert.throws(()=>parseCapCutExport('ộ'.repeat(400_000)),/1 MiB/);
  const one = task('one');
  assert.ok(parseCapCutExport(payload({...one,receipt:42}))[0].error);
  assert.ok(parseCapCutExport(payload(one,one)).every(row=>row.error));
  assert.equal(importPlan(defaultUsage(),[one,task('two')],[one.externalKey]).usage.tasks.length,1);
});

test('Engine links allow loopback HTTP and HTTPS origins without credentials or embedded data', () => {
  assert.equal(capcutAddress('http://127.0.0.1:8765/'),'http://127.0.0.1:8765');
  assert.equal(capcutAddress('https://capcut.home.example/'),'https://capcut.home.example');
  for (const unsafe of ['http://192.168.1.10:8765','https://u:p@lab.test','https://lab.test/pair',
    'https://lab.test/?code=12345678','javascript:alert(1)','https://lab.test/#key']) assert.equal(capcutAddress(unsafe),'');
});
