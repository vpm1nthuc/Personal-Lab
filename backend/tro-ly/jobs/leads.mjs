// Posts from places that may not be read automatically: Facebook groups, LinkedIn, sites that refuse robots.
// Only two doors are used: mail that these sites already send to the user, and what a public search engine shows.
import {completeJob, hostName} from '../../../frontend/src/career/career-import.js';
import {urlKey} from '../../../frontend/src/career/career-filter.js';
import {fold, parseDay} from '../../../frontend/src/career/career-text.js';
import {searchWeb} from '../ai/ai.mjs';
import {hub, hubReady} from '../connect/hub.mjs';
import {readJson, today, writeJson} from '../core/home.mjs';
import {promise, worthOpening} from './sources.mjs';

const hiring = /\b(?:tuyen (?:dung|thuc tap|sinh vien|fresher|intern|nhan vien|ai|gap)|can tuyen|dang tuyen|ung tuyen|hiring|we are looking|join our team|gui cv|send (?:your )?cv|recruit)/;
const local = /hcm|ho chi minh|sai gon|\bq\.? ?\d|quan \d|dis(?:trict|\.)? ?\d|binh thanh|thu duc|tan binh|phu nhuan|go vap/;

/** The first line that names a position; group posts often start with a greeting or a row of icons. */
export function postTitle(text) {
  const lines = String(text).split('\n').map(line => line.replace(/^[^\p{L}\p{N}[]+|[^\p{L}\p{N}\])+#.!?]+$/gu, '')).filter(line => line.length > 5);
  return (lines.slice(0, 12).find(line => line.length < 160 && worthOpening(line) && /tuyen|intern|fresher|engineer|developer|thuc tap|vi tri|position/.test(fold(line))) || lines.find(line => worthOpening(line)) || lines[0] || 'Tin từ người dùng').slice(0, 160);
}
/** Turns a pasted or mailed post into the same shape the job boards give. */
export function jobFromText(text, {url = '', source = 'facebook', at = new Date().toISOString(), company = ''} = {}) {
  const plain = fold(text);
  return {...completeJob({title: postTitle(text), company, description: String(text).trim(), location: local.test(plain) ? 'Hồ Chí Minh' : '', url, reliability: 'manual'}),
    postedAt: at.slice(0, 10), sources: [{source, url, externalId: '', seenAt: at}]};
}

/** Facebook notices that carry the whole post become candidates; the rest are links for the user to open. */
export function sortMails(mails) {
  const jobs = [], leads = [];
  for (const mail of mails) {
    if (mail.kind === 'facebook') {
      const plain = fold(mail.subject + ' ' + mail.text);
      if (!hiring.test(plain) || !worthOpening(mail.text.slice(0, 400))) continue;
      const cut = /(?:…|\.\.\.|xem thêm|see more)\s*$/i.test(mail.text);
      if (mail.text.length >= 350 && !cut) jobs.push(jobFromText(mail.text, {url: mail.url, source: 'facebook', at: mail.at}));
      else leads.push({title: postTitle(mail.text), url: mail.url, via: 'Nhóm Facebook ' + mail.group, at: mail.at});
    } else for (const link of mail.links) if (worthOpening(link.text) && !/unsubscribe|hủy đăng ký|xem tất cả|see all/i.test(link.text)) leads.push({title: link.text, url: link.url, via: 'Thư báo việc của ' + mail.domain, at: mail.at});
  }
  return {jobs, leads};
}

const text = {type: 'string'};
const found = {type: 'object', additionalProperties: false, required: ['items'], properties: {items: {type: 'array', items: {type: 'object', additionalProperties: false, required: ['title', 'company', 'city', 'date', 'source'], properties: {title: text, company: text, city: text, date: text, source: {type: 'integer'}}}}}};
/** Asks a search engine for public posts. Whatever it returns is a link to open, never a job to score. */
export async function searchPosts(config, now = Date.now(), search = searchWeb) {
  const [y, m] = today(now).split('-');
  const result = await search('timWeb', `Tìm trên web các bài đăng tuyển dụng công khai còn mới (tháng ${Number(m)}/${y}) tại TP.HCM cho thực tập sinh hoặc fresher về ${config.tuKhoa.slice(0, 4).join(', ')}. Ưu tiên bài trên facebook.com và linkedin.com (thử site:facebook.com và site:linkedin.com), sau đó tới trang tuyển dụng của công ty. Liệt kê từng bài: chức danh, công ty, thành phố, ngày đăng nếu thấy. Không liệt kê bài đã hết hạn.`,
    found, 'Lập danh sách tin tuyển dụng nhắc tới trong đoạn văn. date dạng YYYY-MM-DD nếu có, không thì rỗng.');
  if (!result) return [];
  return result.value.items.filter(item => result.pages[item.source - 1] && (!item.city || local.test(fold(item.city)))).map(item => ({title: [item.title, item.company].filter(Boolean).join(' · ').slice(0, 180), url: result.pages[item.source - 1].url, via: 'Tìm web: ' + hostName(result.pages[item.source - 1].url), at: parseDay(item.date) || today(now)})).filter(item => worthOpening(item.title));
}

const same = title => fold(title).replace(/[^a-z0-9]+/g, '');
/** Remembers what was shown, so the same post never comes back under another tracking link. */
export async function gatherLeads({config, log, now = Date.now(), ready = hubReady, ask = hub, search = searchPosts}) {
  const book = readJson('tin-can-mo.json', {since: 0, searched: '', items: []}), known = new Set(book.items.flatMap(item => [urlKey(item.url), same(item.title)])), notes = [];
  let jobs = [], fresh = [];
  if (ready()) {
    try {
      const {mails} = await ask('jobMail', {since: Math.max(book.since, now - 7 * 864e5)}), sorted = sortMails(mails);
      jobs = sorted.jobs;fresh = sorted.leads;book.since = now - 10 * 60e3;
      log(`Thư báo việc và nhóm Facebook: ${mails.length} thư, ${jobs.length} bài đọc được trọn vẹn, ${fresh.length} link cần mở.`);
    } catch (error) {notes.push('Chưa đọc được thư báo việc: ' + error.message);}
  }
  if (config.timWeb && book.searched !== today(now)) {
    try {const items = await search(config, now);fresh.push(...items);book.searched = today(now);if (items.length) log(`Tìm web: ${items.length} bài công khai.`);}
    catch (error) {notes.push(error.message);}
  }
  const added = [];
  for (const item of fresh) {
    const marks = [urlKey(item.url), same(item.title)].filter(Boolean);
    if (marks.some(mark => known.has(mark))) continue;
    marks.forEach(mark => known.add(mark));added.push({...item, found: new Date(now).toISOString(), good: promise(item.title) >= 6});
  }
  const old = new Date(now - 60 * 864e5).toISOString();
  writeJson('tin-can-mo.json', {...book, items: [...added, ...book.items].filter(item => item.found > old).slice(0, 400)});
  return {jobs, leads: added, notes};
}

/**
 * Links that look worth opening and were not mailed yet. They wait for the day's first mail unless something urgent goes out anyway.
 * Posts of companies that already have an application only count; some of them repost the same internship many times.
 */
export function dueLeads(applied, {day, now = false}) {
  const book = readJson('tin-can-mo.json', {items: []}), plain = value => fold(value).replace(/[^a-z0-9]+/g, ' ').trim();
  const names = applied.map(plain).filter(name => name.length > 4), open = now || book.mailed !== day ? book.items.filter(item => item.good && !item.told && !/based on your alert/i.test(item.title)) : [];
  const old = open.filter(item => names.some(name => plain(item.title).includes(name))), leads = open.filter(item => !old.includes(item)).slice(0, 15), keys = new Set([...leads, ...old].map(item => item.url));
  return {leads, skipped: old.length, done: () => {if (leads.length) writeJson('tin-can-mo.json', {...book, mailed: day, items: book.items.map(item => keys.has(item.url) ? {...item, told: true} : item)});}};
}
