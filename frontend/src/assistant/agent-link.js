// The bridge to the background agent: a private folder on this computer that only this browser can open.
// lab.json is what the agent wrote; phan-hoi.json is what the user decided. Nothing is uploaded.
import {cleanLink} from '../app/core.js';
import {normalizeDigest} from './radar.js';
import {normalizeReport} from './report-view.js';

const store = 'files';
/** @returns {Promise<IDBDatabase>} */
const open = () => new Promise((done, fail) => {
  const request = globalThis.indexedDB.open('lab-agent', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(store);
  request.onsuccess = () => done(request.result);
  request.onerror = () => fail(request.error);
});
async function run(mode, work) {
  const db = await open();
  try {
    return await new Promise((done, fail) => {
      const deal = db.transaction(store, mode), request = work(deal.objectStore(store));
      deal.oncomplete = () => done(request.result);
      deal.onerror = deal.onabort = () => fail(deal.error);
    });
  } finally {db.close();}
}
export const recall = key => run('readonly', box => box.get(key));
export const keep = (key, value) => run('readwrite', box => value === undefined ? box.delete(key) : box.put(value, key));

export const canLink = () => typeof (/** @type {any} */(globalThis)).showDirectoryPicker === 'function';
export const pickFolder = () => (/** @type {any} */(globalThis)).showDirectoryPicker({id: 'lab-agent', mode: 'readwrite'});
export async function allowed(folder, ask = false) {
  const wish = {mode: 'readwrite'}, now = await folder.queryPermission(wish);
  return now === 'granted' || (ask && await folder.requestPermission(wish) === 'granted');
}

/** Opens a file below the linked folder. The path comes from lab.json, so it may not climb out. */
export async function openFile(folder, path) {
  const parts = String(path).split('/');
  if (!path || parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) throw Error('Đường dẫn file không hợp lệ.');
  let dir = folder;
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
  return (await dir.getFileHandle(parts.at(-1))).getFile();
}
export async function readFolder(folder) {
  let file;
  try {file = await openFile(folder, 'lab.json');} catch (error) {
    if (error?.name === 'NotFoundError') throw Error('Thư mục này chưa có lab.json. Chọn đúng thư mục dữ liệu của trợ lý, hoặc chạy trợ lý một lần trước.');
    throw error;
  }
  return normalizeLab(JSON.parse(await file.text()));
}
/** Keeps what is already in the file for keys this browser does not know about. */
export async function writeDecisions(folder, decisions, radar) {
  let old = {};
  try {old = JSON.parse(await (await openFile(folder, 'phan-hoi.json')).text());} catch (error) {if (error?.name !== 'NotFoundError') throw error;}
  const target = await (await folder.getFileHandle('phan-hoi.json', {create: true})).createWritable();
  await target.write(JSON.stringify({...old, version: 1, jobs: {...old.jobs, ...decisions}, radar}, null, 2) + '\n');
  await target.close();
}

const text = (value, max = 400) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const list = value => Array.isArray(value) ? value : [];
const words = (value, max = 12) => list(value).map(item => text(item, 300)).filter(Boolean).slice(0, max);
const number = value => Number.isFinite(value) ? value : 0;
const stamp = value => Number.isFinite(Date.parse(value)) ? value : '';
const day = value => /^\d{4}-\d\d-\d\d$/.test(value || '') ? value : '';
const stagesKnown = new Set(['ready', 'sent', 'near', 'low']);
function normalizeItem(raw) {
  if (!raw || !text(raw.key, 600) || !text(raw.title) || !stagesKnown.has(raw.stage)) return null;
  const background = raw.background && typeof raw.background === 'object' ? {about: text(raw.background.about, 500), level: text(raw.background.level, 20), concerns: list(raw.background.concerns).map(item => ({claim: text(item?.claim, 300), url: cleanLink(item?.url)})).filter(item => item.claim).slice(0, 5)} : null;
  return {key: text(raw.key, 600), stage: raw.stage, title: text(raw.title, 240), company: text(raw.company, 200), location: text(raw.location, 300), url: cleanLink(raw.url), source: text(raw.source, 80), deadline: day(raw.deadline), at: stamp(raw.at), readyAt: stamp(raw.readyAt),
    score: number(raw.score), raw: number(raw.raw), summary: text(raw.summary, 900), payText: text(raw.payText, 240), stops: words(raw.stops), missing: words(raw.missing), asks: words(raw.asks), redFlags: words(list(raw.redFlags).map(item => item?.flag ?? item)),
    background, contact: raw.contact && typeof raw.contact === 'object' ? {state: text(raw.contact.state, 20), date: day(raw.contact.date), note: text(raw.contact.note, 300)} : null,
    requirements: list(raw.requirements).map(item => ({text: text(item?.text, 400), kind: text(item?.kind, 20), match: text(item?.match, 20), factIds: words(item?.factIds), note: text(item?.note, 400)})).filter(item => item.text).slice(0, 40),
    apply: {method: text(raw.apply?.method, 20), email: text(raw.apply?.email, 200), zalo: text(raw.apply?.zalo, 40)}, subject: text(raw.subject, 300), letter: text(raw.letter, 9000), zalo: text(raw.zalo, 3000), cv: text(raw.cv, 400),
    draftUrl: /^https:\/\/mail\.google\.com\//.test(raw.draftUrl || '') ? raw.draftUrl : '', passed: raw.passed === true, fixes: words(raw.checks?.fixes)};
}
/** Reads the agent's file. Everything in it is treated as text from outside: unknown fields are dropped. */
export function normalizeLab(raw) {
  if (raw?.format !== 'personal-lab-agent') throw Error('Đây không phải file lab.json của trợ lý.');
  if (raw.version !== 1) throw Error('lab.json thuộc phiên bản khác với trang này. Cập nhật Lab rồi mở lại.');
  const run = raw.run || {}, group = name => list(raw[name]).map(normalizeItem).filter(Boolean);
  return {generatedAt: stamp(raw.generatedAt), threshold: number(raw.threshold) || 8, autoSend: raw.autoSend === true, waiting: number(raw.waiting),
    run: {at: stamp(run.at), found: number(run.found), scored: number(run.scored), ready: number(run.ready), notes: words(run.notes), sources: list(run.sources).map(item => ({name: text(item?.name, 80), listed: number(item?.listed), opened: number(item?.opened), errors: words(item?.errors, 3)})).filter(item => item.name)},
    ready: group('ready'), sent: group('sent'), near: group('near'), low: group('low'),
    screened: list(raw.screened).map(item => ({title: text(item?.title, 240), company: text(item?.company, 200), url: cleanLink(item?.url), why: text(item?.why, 300)})).filter(item => item.title).slice(0, 60),
    facts: Object.fromEntries(Object.entries(raw.facts || {}).slice(0, 200).map(([id, fact]) => [id, {text: text(fact?.text, 600), source: text(fact?.source, 40), links: list(fact?.links).map(cleanLink).filter(Boolean)}])),
    gaps: list(raw.gaps).map(item => ({skill: text(item?.skill, 80), count: number(item?.count), titles: words(item?.titles, 3)})).filter(item => item.skill).slice(0, 8),
    leads: list(raw.leads).map(item => ({title: text(item?.title, 200), url: cleanLink(item?.url), via: text(item?.via, 100)})).filter(item => item.title && item.url).slice(0, 40),
    reports: {week: normalizeReport(raw.reports?.week), month: normalizeReport(raw.reports?.month)}, radar: normalizeDigest(raw.radar), income: normalizeIdeas(raw.income)};
}
function normalizeIdeas(raw) {
  const keys = ['title', 'buyer', 'problem', 'product', 'price', 'channel', 'fit', 'rivals', 'firstTest', 'stopRule', 'risk'];
  const ideas = list(raw?.ideas).map(item => ({...Object.fromEntries(keys.map(name => [name, text(item?.[name], 900)])), hours: number(item?.hours), evidence: list(item?.evidence).map(row => ({claim: text(row?.claim, 400), url: cleanLink(row?.url), checked: row?.state === 'found'})).filter(row => row.url && row.claim).slice(0, 4)})).filter(item => item.title && item.evidence.length).slice(0, 6);
  return ideas.length ? {at: stamp(raw.at), ideas} : null;
}

/** The user's latest decision wins over the stage the agent last saw. */
export function applyDecisions(lab, decisions) {
  const of = item => decisions[item.key]?.decision;
  const moved = [...lab.ready, ...lab.near].filter(item => of(item) === 'sent').map(item => ({...item, stage: 'sent', contact: item.contact?.state === 'replied' ? item.contact : {state: 'sent', date: (decisions[item.key].at || '').slice(0, 10), note: ''}}));
  return {...lab, ready: lab.ready.filter(item => !of(item)), near: lab.near.filter(item => !of(item)), sent: [...moved, ...lab.sent], skipped: [...lab.ready, ...lab.near].filter(item => of(item) === 'skipped')};
}
