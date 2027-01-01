// Weekly and monthly numbers. Everything is counted from records; no AI is involved, so the same data always gives the same dashboard.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {normalizeReport, reportView} from '../../../frontend/src/assistant/report-view.js';
import {loadState} from '../jobs/career.mjs';
import {hub, hubReady} from '../connect/hub.mjs';
import {file, readJson, repoRoot, today, writeJson} from '../core/home.mjs';

const shift = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const weekday = day => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
const startOf = day => new Date(day + 'T00:00:00+07:00').toISOString();
/** The week runs Monday to Sunday. */
export function period(kind, day) {
  if (kind === 'week') {const from = shift(day, -weekday(day));return {from, to: shift(from, 6)};}
  const from = day.slice(0, 8) + '01', next = shift(from, 32).slice(0, 8) + '01';
  return {from, to: shift(next, -1)};
}
export const before = (kind, from) => period(kind, shift(from, -1));

/** Which dashboards are due now: from Sunday 19:00 and from the last evening of the month, or later if the computer was off. */
export function due(now, done = {}) {
  const day = today(now), hour = Number(new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23'}).format(now)), out = [];
  for (const kind of ['week', 'month']) {
    const current = period(kind, day), target = day === current.to && hour >= 19 ? current : before(kind, current.from);
    // A period that ended long ago is history, not news.
    if (done[kind] !== target.from && Date.parse(day) - Date.parse(target.to) <= (kind === 'week' ? 3 : 6) * 864e5) out.push({kind, ...target});
  }
  return out;
}

const inside = (value, {from, to}) => {if (!value) return false;const day = value.length > 10 ? today(Date.parse(value)) : value;return day >= from && day <= to;};
export function jobNumbers(state, range) {
  const jobs = Object.values(state.jobs), runs = state.runs.filter(run => inside(run.at, range)), sum = field => runs.reduce((total, run) => total + (run[field] || 0), 0);
  const sentDay = item => item.decidedAt || item.contact?.date || '', ready = jobs.filter(item => inside(item.readyAt, range)), sent = jobs.filter(item => item.stage === 'sent' && inside(sentDay(item), range)), replied = jobs.filter(item => item.contact?.state === 'replied' && inside(item.contact.date, range));
  const byDay = new Map();
  for (const run of runs) {const day = today(Date.parse(run.at));byDay.set(day, (byDay.get(day) || 0) + run.found);}
  const label = item => item.contact?.state === 'replied' ? {refused: 'đã trả lời, chưa phù hợp', invite: 'mời trao đổi'}[item.contact.kind] || (inside(item.contact.date, range) || !item.contact.date ? 'đã trả lời' : 'đã trả lời ngày ' + item.contact.date.split('-').reverse().join('/')) : item.stage === 'sent' ? 'đã nộp' : item.stage === 'skipped' ? 'bạn bỏ qua' : item.stage === 'expired' ? 'hết hạn' : 'chờ bạn duyệt';
  return {found: sum('found'), scored: sum('scored'), ready: ready.length, sent: sent.length, replied: replied.length, byDay,
    list: [...new Set([...replied, ...sent, ...ready])].sort((a, b) => (b.score || 0) - (a.score || 0)).map(item => ({title: item.title, company: item.company, score: item.score || 0, state: label(item)}))};
}

/** Public commits by this user, from GitHub's search. Private repositories are not visible here. */
export async function commits(owner, {from, to}, request = fetch) {
  const query = encodeURIComponent(`author:${owner} author-date:${shift(from, -1)}..${shift(to, 1)}`);
  const reply = await request(`https://api.github.com/search/commits?q=${query}&per_page=100&sort=author-date`, {headers: {Accept: 'application/vnd.github+json'}, signal: AbortSignal.timeout(20e3)});
  if (!reply.ok) throw Error('GitHub trả về HTTP ' + reply.status);
  const data = await reply.json(), byDay = new Map(), repos = new Map();
  let total = 0;
  for (const item of data.items) {
    const day = today(Date.parse(item.commit.author.date));
    if (day < from || day > to) continue;
    total++;byDay.set(day, (byDay.get(day) || 0) + 1);repos.set(item.repository.name, (repos.get(item.repository.name) || 0) + 1);
  }
  return {total, more: data.total_count > data.items.length, byDay, repos: [...repos].map(([name, count]) => ({name, count})).sort((a, b) => b.count - a.count)};
}

export function eventNumbers(events, {from, to}) {
  const byDay = new Map(), groups = new Map();let hours = 0, count = 0;
  for (const event of events) {
    const day = today(Date.parse(event.start));
    if (day < from || day > to) continue;
    const size = event.allDay ? 0 : Math.min(16, (Date.parse(event.end) - Date.parse(event.start)) / 36e5), row = groups.get(event.title) || {title: event.title, count: 0, hours: 0};
    count++;hours += size;byDay.set(day, (byDay.get(day) || 0) + size);groups.set(event.title, {...row, count: row.count + 1, hours: row.hours + size});
  }
  return {count, hours, byDay, groups: [...groups.values()].sort((a, b) => b.hours - a.hours || b.count - a.count)};
}

const serviceName = id => id.startsWith('claude:') ? 'Claude (gói của bạn)' : id.startsWith('gemini:') ? 'Gemini miễn phí' : id;
export function aiNumbers(book, range) {
  const rows = new Map();
  for (const [day, tasks] of Object.entries(book)) if (day >= range.from && day <= range.to) for (const [key, used] of Object.entries(tasks)) {
    const id = key.split('|')[1], name = serviceName(id), row = rows.get(name) || {name, calls: 0, failed: 0, free: !id.startsWith('claude:')};
    rows.set(name, {...row, calls: row.calls + used.calls, failed: row.failed + used.failed});
  }
  return [...rows.values()].sort((a, b) => b.calls - a.calls);
}

/** Two or three plain sentences, each one a direct reading of the numbers. */
export function remarks({jobs, old, code, plan, waiting, kind}) {
  const than = kind === 'week' ? 'tuần' : 'tháng', out = [];
  if (jobs.replied) out.push(`${jobs.replied} công ty đã trả lời trong ${than} này.`);
  if (waiting) out.push(`${waiting} hồ sơ đã soạn đang chờ bạn quyết định. Nhắn /viec để xem.`);
  if (!jobs.sent) out.push(`Chưa nộp hồ sơ nào trong ${than} này${old.sent ? `, ${than} trước nộp ${old.sent}` : ''}.`);
  else out.push(`Đã nộp ${jobs.sent} hồ sơ${jobs.found ? ` từ ${jobs.found} tin đọc được` : ''}.`);
  if (code?.repos.length) out.push(`Dự án bạn làm nhiều nhất là ${code.repos[0].name}, ${code.repos[0].count} commit.`);
  if (plan?.count) out.push(`Lịch có ${plan.count} việc, ${Math.round(plan.hours * 10) / 10} giờ.`);
  return out;
}

/** @param {'week'|'month'} kind @param {{now?:number, range?:{from:string,to:string}, github?:string, request?:typeof fetch, ask?:Function, ready?:()=>boolean, state?:any, book?:any}} [options] */
export async function buildReport(kind, {now = Date.now(), range = period(kind, today(now)), github = '', request = fetch, ask = hub, ready = hubReady, state = loadState(), book = readJson('ai-da-dung.json', {})} = {}) {
  const last = before(kind, range.from), missing = [], owner = github.replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
  const safe = async (name, work) => {try {return await work();} catch (error) {missing.push(`Chưa lấy được ${name}: ${error.message}`);return null;}};
  const calendar = value => ask('events', {from: startOf(value.from), to: startOf(shift(value.to, 1))}).then(reply => eventNumbers(reply.events, value));
  const [code, oldCode, plan, oldPlan] = await Promise.all([owner ? safe('commit GitHub', () => commits(owner, range, request)) : null, owner ? commits(owner, last, request).catch(() => null) : null, ready() ? safe('lịch Google', () => calendar(range)) : null, ready() ? calendar(last).catch(() => null) : null]);
  if (!ready()) missing.push('Lịch Google chưa được nối.');
  if (code?.more) missing.push('GitHub chỉ trả 100 commit gần nhất, số thật cao hơn.');
  const jobs = jobNumbers(state, range), old = jobNumbers(state, last), waiting = Object.values(state.jobs).filter(item => item.stage === 'ready').length;
  // A first period has nothing honest to compare with.
  const known = state.runs.some(run => inside(run.at, last)), days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 864e5) + 1;
  return normalizeReport({kind, ...range, partial: today(now) < range.to, generatedAt: new Date(now).toISOString(),
    totals: [{id: 'ready', label: 'Hồ sơ đã soạn', value: jobs.ready, before: known ? old.ready : null}, {id: 'sent', label: 'Hồ sơ đã nộp', value: jobs.sent, before: old.sent || known ? old.sent : null}, {id: 'replied', label: 'Công ty trả lời', value: jobs.replied, before: old.replied || known ? old.replied : null},
      {id: 'commits', label: 'Commit', value: code ? code.total : null, before: oldCode ? oldCode.total : null}, {id: 'hours', label: 'Giờ có lịch', value: plan ? Math.round(plan.hours * 10) / 10 : null, before: oldPlan ? Math.round(oldPlan.hours * 10) / 10 : null, unit: 'giờ'}],
    funnel: [{label: 'Tin đã đọc', value: jobs.found}, {label: 'Đã chấm điểm', value: jobs.scored}, {label: 'Đã soạn hồ sơ', value: jobs.ready}, {label: 'Đã nộp', value: jobs.sent}, {label: 'Có trả lời', value: jobs.replied}],
    days: Array.from({length: days}, (_, i) => shift(range.from, i)).map(day => ({day, posts: jobs.byDay.get(day) || 0, commits: code?.byDay.get(day) || 0, hours: Math.round((plan?.byDay.get(day) || 0) * 10) / 10})),
    repos: code?.repos || [], applications: jobs.list, events: plan?.groups.map(item => ({...item, hours: Math.round(item.hours * 10) / 10})) || [], ai: aiNumbers(book, range), points: remarks({jobs, old, code, plan, waiting, kind}), missing});
}

const tokens = '--ink:#192b25;--soft:#40594d;--muted:#54685e;--hair:#dee5d9;--stroke:#b9c6b8;--accent:#1c6649;--panel:#fffef8';
export function reportHtml(report) {
  const css = fs.readFileSync(path.join(repoRoot, 'frontend/styles/report.css'), 'utf8');
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Personal AI Lab</title><style>:root{${tokens}}*{box-sizing:border-box}body{margin:0;padding:30px 32px;width:1080px;background:#f6f7ef;color:var(--ink);font:16px/1.5 "Segoe UI",system-ui,sans-serif}.rp-table{display:none}${css}.rp-table{display:none}</style><body>${reportView(report)}</body></html>`;
}
/** Draws the dashboard as a picture and keeps it, so a month later the week can still be opened. */
export async function saveReport(report) {
  const {chromium} = await import(pathToFileURL(path.join(repoRoot, 'scripts/browser.mjs')).href), target = file('thong-ke', `${report.from}_${report.kind}.png`);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 1080, height: 800}, deviceScaleFactor: 1.5});
    await page.setContent(reportHtml(report));
    await page.screenshot({path: target, fullPage: true});
  } finally {await browser.close();}
  writeJson('thong-ke.json', {...readJson('thong-ke.json', {}), [report.kind]: report});
  return target;
}
