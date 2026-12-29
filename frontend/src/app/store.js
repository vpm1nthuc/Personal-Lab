import {defaultUsage,normalizeUsage,sessionDuration} from '../usage/ai-usage-core.js';
import {normalizeSchedule} from '../workspace/calendar.js';
import {defaultPlanner,normalizePlanner,pauseTimer} from '../workspace/focus.js';
import {initialSources} from './data.js';
import {normalizeInbox} from '../groups/group-core.js';
import {defaultCareer,normalizeCareer} from '../career/career-model.js';
import {cleanLink, statuses, validateProject} from './core.js';
import {defaultRadar, normalizeRadar} from '../assistant/radar.js';

export {cleanLink};
export const storageKey = 'personal-ai-lab-v3';
const recoveryKey = 'lab-v3-recovery';
export const quarantineKey = 'lab-v3-unreadable';
const protectedKeys = new Set(['apiKey','aiKey','pairKey','aiSettings','secrets','accessToken','pageToken','providerKey','connectionSecret']);
const stripCredentials = (key, value) => protectedKeys.has(key) ? undefined : value;
const clone = value => JSON.parse(JSON.stringify(value, stripCredentials));
export const makeId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);

export function defaultState(projects = []) {
  return {version:3, theme:'dark', githubUser:'vpm1nthuc', githubSyncAt:0, projects:clone(projects),
    ideas:[], sources:clone(initialSources), notes:'', prompts:[], documents:[], tasks:[], saved:[],
    opportunityNotes:[], deletedRepos:[], planner:defaultPlanner(), aiUsage:defaultUsage(), groupInbox:{groups:[], posts:[]}, career:defaultCareer(), radar:defaultRadar(), legacy:null, lastEdited:new Date().toISOString()};
}

const oldStatus = {active:'In Progress', planned:'Planning', paused:'Planning', done:'Completed'};
const text = value => typeof value === 'string' && !!value.trim();
const lists = ['projects','sources','ideas','prompts','documents','tasks','saved','opportunityNotes','deletedRepos'];

function migrateLegacy(value, state) {
  state.legacy = clone(value);
  state.version = 3;
  state.theme = value.theme === 'light' ? 'light' : 'dark';
  state.projects = value.projects.map(project => ({...project, id:project.id || makeId(),
    status:statuses.includes(project.status) ? project.status : oldStatus[project.status] || 'In Progress',
    tech:project.tech || [], notes:project.notes || '', next:project.next || '', docs:project.docs || ''}));
  state.prompts = (value.prompts || []).map(prompt => ({...prompt, text:prompt.text || prompt.system || '', tests:prompt.tests || []}));
  state.ideas = (value.ideas || value.experiments || []).map(idea => ({...idea, hours:Number(idea.hours) || 0}));
  state.sources = (value.sources?.length ? value.sources : initialSources).map(source => ({...source,
    type:source.type || 'manual', category:source.category || source.kind || 'Software'}));
}

export function validateBackup(raw) {
  const payload = ['thuc-lab-backup','personal-ai-lab-backup'].includes(raw?.format) ? raw.data : raw;
  if (!payload || !Array.isArray(payload.projects) || !([2,3].includes(payload.version) || payload.schema === 1))
    throw new Error('Không nhận diện backup Lab v1/v2/v3.');
  const encoded = JSON.stringify(payload, stripCredentials);
  if (encoded.length > 16000000) throw new Error('Backup vượt 16 MB.');
  const value = JSON.parse(encoded);
  const state = {...defaultState(), ...value};
  if (value.version !== 3) migrateLegacy(value, state);
  else if (!value.ideas && Array.isArray(value.experiments)) state.ideas = value.experiments;

  state.groupInbox = normalizeInbox(state.groupInbox);
  state.planner = normalizePlanner(state.planner);
  state.aiUsage = normalizeUsage(state.aiUsage,true);
  state.career = normalizeCareer(state.career);
  state.radar = normalizeRadar(state.radar);
  for (const key of lists)
    if (!Array.isArray(state[key]) || state[key].length > 3000) throw new Error('Danh sách ' + key + ' không hợp lệ.');
  if (!['dark','light'].includes(state.theme) || typeof state.notes !== 'string') throw new Error('Thiết lập không hợp lệ.');
  state.projects.forEach(validateProject);
  for (const item of state.sources)
    if (!item || !text(item.title) || !cleanLink(item.url) || !['manual','rss','github','hn','devto'].includes(item.type))
      throw new Error('Nguồn không hợp lệ.');
  for (const idea of state.ideas)
    if (!idea || !text(idea.title) || !['cost','revenue','hours'].every(key => Number.isFinite(idea[key]) && idea[key] >= 0))
      throw new Error('Thu, chi và giờ phải là số không âm.');
  for (const prompt of state.prompts)
    if (!prompt || typeof prompt.text !== 'string' || !text(prompt.title) || !Array.isArray(prompt.tests) || prompt.tests.some(test => !test || typeof test !== 'object'))
      throw new Error('Prompt không hợp lệ.');
  for (const doc of state.documents)
    if (!doc || !text(doc.title) || typeof doc.text !== 'string' || (doc.url && !cleanLink(doc.url))) throw new Error('Tài liệu không hợp lệ.');
  for (const item of state.saved)
    if (!item || !text(item.title) || !cleanLink(item.url)) throw new Error('Bài lưu không hợp lệ.');
  for (const task of state.tasks) {
    if (!task || !text(task.title) || !['todo','doing','done'].includes(task.stage)) throw new Error('Task không hợp lệ.');
    task.schedule = normalizeSchedule(task.schedule);
    if (task.projectId != null && typeof task.projectId!=='string') throw new Error('Liên kết project của công việc không hợp lệ.');
    if (task.sourceUrl && !cleanLink(task.sourceUrl)) throw new Error('Liên kết nguồn của công việc không hợp lệ.');
  }
  for (const item of state.opportunityNotes)
    if (!item || !text(item.title) || typeof item.text !== 'string' || (item.url && !cleanLink(item.url))) throw new Error('Cơ hội không hợp lệ.');
  if (state.deletedRepos.some(item => typeof item !== 'string')) throw new Error('Lịch sử repository không hợp lệ.');

  for (const key of lists.filter(list => list !== 'deletedRepos')) {
    const ids = new Set();
    for (const item of state[key]) {
      if (!item.id) item.id = makeId();
      if (typeof item.id !== 'string' || ids.has(item.id)) throw new Error('ID trùng hoặc không hợp lệ trong ' + key + '.');
      ids.add(item.id);
    }
  }
  return state;
}

export function readState(storage = globalThis.localStorage) {
  const current = storage.getItem(storageKey);
  let firstError;
  if (current !== null) {
    try { return validateBackup(JSON.parse(current)); }
    catch (error) { firstError = error; }
  }
  const alternatives = [recoveryKey, 'personal-ai-lab-v2'];
  if (storage.key) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith('thuc-lab:') && !/private-provider|focus/.test(key)) alternatives.push(key);
    }
  }
  for (const key of alternatives) {
    const raw = storage.getItem(key);
    if (!raw) continue;
    try { return validateBackup(JSON.parse(raw)); }
    catch (error) { firstError ??= error; }
  }
  if (firstError) throw firstError;
  return null;
}

/** Startup falls back to an older copy when the main record is unreadable, and the next save
 * then replaces that record. Keep the original text first so nothing is lost for good. */
export function quarantineUnreadable(storage = globalThis.localStorage) {
  const raw = storage.getItem(storageKey);
  if (raw === null) return false;
  try { validateBackup(JSON.parse(raw)); return false; }
  catch { storage.setItem(quarantineKey, raw); return true; }
}

export function writeState(state, storage = globalThis.localStorage) {
  const validated = validateBackup(state);
  validated.lastEdited = new Date().toISOString();
  storage.setItem(storageKey, JSON.stringify(validated));
  state.lastEdited = validated.lastEdited;
  return state;
}

export function backupSnapshot(state, now = Date.now()) {
  const snapshot = validateBackup(state);
  snapshot.planner.timer = pauseTimer(snapshot.planner.timer, now);
  snapshot.aiUsage.sessions = snapshot.aiUsage.sessions.map(s => s.runningSince ? {...s, activeMs:sessionDuration(s,now), runningSince:''} : s);
  return snapshot;
}

export function downloadJson(value, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value,stripCredentials,2)], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
