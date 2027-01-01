// The daily job pipeline: find → screen → score → background checks → write → draft in Gmail. Sending stays with the user.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {compareJobs, screenJob, urlKey} from '../../../frontend/src/career/career-filter.js';
import {defaultCriteria} from '../../../frontend/src/career/career-model.js';
import {detectSkills, skillLabel} from '../../../frontend/src/career/career-skills.js';
import {fold} from '../../../frontend/src/career/career-text.js';
import {LimitError} from '../ai/claude.mjs';
import {checkCompany} from './company.mjs';
import {renderCv} from './cv.mjs';
import {loadProfile, verifyFacts} from './facts.mjs';
import {file, readJson, slug, today, writeJson} from '../core/home.mjs';
import {gatherLeads} from './leads.mjs';
import {checkMailbox, createDraft, sendNow} from '../connect/mail.mjs';
import {scoreJob} from './score.mjs';
import {boards, findJobs, promise} from './sources.mjs';
import {letterText, writePack} from './write.mjs';

/** Runs `work` over the items a few at a time and keeps the order. One failure does not stop the others. */
export async function pool(size, items, work) {
  const out = Array(items.length);let next = 0;
  await Promise.all(Array.from({length: Math.min(size, items.length)}, async () => {
    for (let i = next++; i < items.length; i = next++) try {out[i] = {value: await work(items[i])};} catch (error) {out[i] = {error};}
  }));
  return out;
}

export const loadState = () => {
  const state = readJson('trang-thai.json', {version: 1, jobs: {}, runs: []});
  if (state.version !== 1) throw Error('trang-thai.json thuộc phiên bản khác, dừng để không làm mất dữ liệu.');
  // Sets prepared before the chat existed were already reported by email.
  if (!state.chat) {
    for (const item of Object.values(state.jobs)) {if (item.stage === 'ready') item.told = item.readyAt || item.at;if (item.contact?.state === 'replied') item.toldReply = true;}
    state.chat = true;
  }
  return state;
};
const nameKey = value => fold(value).replace(/\b(?:cong ty|tnhh|co phan|mtv|jsc|ltd|co|corporation|company|viet nam|vietnam)\b|[^a-z0-9]/g, '');
const avoided = (name, list) => list.some(item => nameKey(item).length > 2 && nameKey(name).includes(nameKey(item)));

/** "Công ty TNHH Sao Mai (Sao Mai Office)" → "SaoMai": short enough for a file name. */
export const shortName = company => [...new Set(slug(String(company).replace(/\([^)]*\)/g, ' ')).split('-').filter(part => part && !/^(cong|ty|tnhh|co|phan|cp|jsc|ltd|mtv|viet|nam|vietnam|company|corporation|corp|tap|doan)$/i.test(part)))].slice(0, 3).join('') || 'CongTy';

/** What the market asks for and the file cannot show, from posts that were otherwise close. */
export function skillGaps(jobs, since) {
  const count = new Map();
  for (const job of jobs.filter(item => item.at >= since && item.raw >= 5)) {
    const names = new Set((job.requirements || []).filter(item => item.match === 'none').flatMap(item => [...detectSkills(item.text).keys()]));
    for (const id of names) count.set(id, [...(count.get(id) || []), job.title]);
  }
  return [...count].map(([id, titles]) => ({skill: skillLabel(id), count: titles.length, titles: titles.slice(0, 3)})).sort((a, b) => b.count - a.count).slice(0, 8);
}

export function signature(profile, lang) {
  const me = profile.nguoi;
  return [lang === 'vi' ? me.ten : me.tenEn, me.dienThoai, me.email, me.github].join('\n');
}
const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const withLinks = value => esc(value).replace(/https:\/\/[^\s<]+[^\s<.,;)]/g, url => `<a href="${url}">${url}</a>`);
export const mailHtml = body => `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#1a1a1a">${body.split('\n\n').map(part => `<p style="margin:0 0 12px">${withLinks(part).replaceAll('\n', '<br>')}</p>`).join('')}</div>`;

/** Every condition has to hold before a letter leaves without a person reading it. The switch is off by default. */
export const mayAutoSend = (config, item, sentToday) => config.tuDongGui === true && sentToday < config.toiDaTuGui && item.apply.method === 'email' && item.passed && item.score >= config.nguong &&
  !item.redFlags.length && !item.asks.length && item.background?.level === 'ok' && item.contact?.state === 'none';

/** Adds a post the user sent. Returns the job it became, or the one it repeats. */
export function addPost(state, job, now = Date.now()) {
  const known = Object.values(state.jobs).find(item => item.post && ['same', 'repost'].includes(compareJobs(item.post, job)));
  if (known) {if (known.stage === 'screened' || known.stage === 'expired') known.stage = 'queue';known.asked = true;return known;}
  const key = urlKey(job.url) || 'chat:' + createHash('sha256').update(fold(job.description).replace(/\W+/g, '')).digest('hex').slice(0, 20);
  const old = state.jobs[key], base = {key, url: job.url, title: job.title, company: job.company, location: job.location, deadline: job.deadline, source: job.sources[0].source, at: new Date(now).toISOString(), asked: true};
  if (old && (old.post || !['screened', 'expired', 'queue'].includes(old.stage))) {if (['screened', 'expired'].includes(old.stage)) old.stage = 'queue';old.asked = true;return old;}
  return state.jobs[key] = {...base, stage: 'queue', post: job};
}

/**
 * search: look for new posts · only: work on these keys and nothing else · tell: called with (kind, item) when the user should know something now.
 * @param {{config:any, log:(line:string)=>void, mail:boolean, now?:number, state?:any, search?:boolean, only?:Set<string>|null, tell?:((kind:string, item:any)=>Promise<void>)|null}} options
 */
export async function runCareer({config, log, mail, now = Date.now(), state = loadState(), search = true, only = null, tell = null}) {
  const day = today(now), profile = loadProfile(), jobs = state.jobs, mine = item => !only || only.has(item.key), run = {at: new Date(now).toISOString(), sources: [], found: 0, screened: 0, scored: 0, ready: 0, notes: []};
  const save = () => writeJson('trang-thai.json', state);
  const {facts, dropped} = await verifyFacts(profile);
  log(`Bằng chứng: ${facts.length} dữ kiện còn đúng trên GitHub hoặc đã được bạn xác nhận, ${dropped.length} tạm bỏ (${dropped.map(item => item.id).join(', ') || 'không có'}).`);

  // The user's decisions from the Lab page come first, so nothing already handled shows up again.
  for (const [key, item] of Object.entries(readJson('phan-hoi.json', {}).jobs || {})) if (jobs[key] && ['sent', 'skipped'].includes(item.decision)) Object.assign(jobs[key], {stage: item.decision, decidedAt: item.at});
  for (const item of Object.values(jobs)) if (item.deadline && item.deadline < day && ['queue', 'ready', 'near'].includes(item.stage)) item.stage = 'expired';

  const reports = search ? await findJobs({words: config.tuKhoa, off: config.nguonTat, limit: config.toiDaTinDoc, seen: url => !!jobs[urlKey(url)], now}) : [];
  const extra = search ? await gatherLeads({config, log, now}) : {jobs: [], leads: [], notes: []};
  run.leads = extra.leads.length;run.notes.push(...extra.notes);
  if (extra.jobs.length) reports.push({id: 'facebook', name: 'Nhóm Facebook (qua thư thông báo)', listed: extra.jobs.length, fresh: extra.jobs.length, opened: extra.jobs.length, errors: [], jobs: extra.jobs.filter(job => !jobs[urlKey(job.url)])});
  run.sources = reports.map(({id, name, listed, fresh, opened, errors}) => ({id, name, listed, fresh, opened, errors}));
  for (const report of run.sources) log(`${report.name}: ${report.listed} tin, ${report.fresh} tin mới đáng mở, đã đọc ${report.opened}.${report.errors.length ? ' Lỗi: ' + report.errors.join('; ') : ''}`);
  const criteria = {...defaultCriteria(), stretchYears: 1}, known = Object.values(jobs).filter(item => item.post).map(item => item.post);
  for (const job of reports.flatMap(report => report.jobs)) {
    const key = urlKey(job.url), base = {key, url: job.url, title: job.title, company: job.company, location: job.location, deadline: job.deadline, source: job.sources[0].source, at: run.at};
    run.found++;
    const twin = known.find(old => ['same', 'repost'].includes(compareJobs(old, job)));
    const screen = screenJob(job, criteria, day), out = twin ? ['Trùng với tin đã có'] : avoided(job.company + ' ' + job.title, config.tranhCongTy) ? ['Công ty bạn không muốn nộp'] : screen.excluded;
    if (out.length) {jobs[key] = {...base, stage: 'screened', why: out[0]};run.screened++;continue;}
    jobs[key] = {...base, stage: 'queue', post: job};known.push(job);
  }
  save();

  const queue = Object.values(jobs).filter(item => item.stage === 'queue' && mine(item)).sort((a, b) => Number(!!b.asked) - Number(!!a.asked) || promise(b.title) - promise(a.title) || (a.deadline || '9').localeCompare(b.deadline || '9')).slice(0, config.toiDaCham);
  const sourceName = id => boards.find(board => board.id === id)?.name.replace(/ \(.*/, '') || {facebook: 'nhóm Facebook'}[id] || 'trang tuyển dụng';
  let limited = false;
  (await pool(4, queue, item => limited ? Promise.reject(new LimitError('đã hết lượt')) : scoreJob(item.post, profile, facts, config.model.cham, {limit: config.nguong}))).forEach(({value, error}, i) => {
    const item = queue[i];
    if (error) {if (error instanceof LimitError) limited = true;run.notes.push(`Chưa chấm được "${item.title}": ${error.message}`);return;}
    run.scored++;
    const near = value.score < config.nguong && value.raw >= config.nguong && value.stops.length === 1 && !value.redFlags.some(flag => flag.severity === 'high');
    Object.assign(item, value, {title: item.post.title, company: value.company || item.company, language: value.language, stage: value.score >= config.nguong ? 'fit' : near ? 'near' : 'low', why: value.stops[0] || value.missing[0] || ''});
    log(`${value.score.toFixed(1)}/10 · ${item.title} · ${item.company}${item.stage === 'fit' ? ' → đạt' : item.stage === 'near' ? ` → vướng: ${value.stops[0]}` : ''}`);
  });
  save();

  // A set that did not pass gets one more try in the next run; after that it is the user's turn.
  const toWrite = item => mine(item) && (item.stage === 'fit' || (item.forced && ['low', 'near'].includes(item.stage) && !!item.post) || (item.stage === 'ready' && !item.passed && (item.tries || 1) < 2));
  const fit = Object.values(jobs).filter(toWrite).sort((a, b) => b.score - a.score || (a.deadline || '9').localeCompare(b.deadline || '9'));
  const waiting = Object.values(jobs).filter(item => !only && ((item.stage === 'ready' && !toWrite(item)) || (item.stage === 'sent' && item.contact?.state !== 'replied')));
  if (mail && fit.length + waiting.length) {
    try {
      const box = await checkMailbox([...fit, ...waiting].slice(0, 15).map(item => ({key: item.key, company: item.company, email: item.apply?.email || ''})), config.model.mail);
      for (const item of [...fit, ...waiting]) {
        const contact = box.get(item.key);
        if (!contact) continue;
        item.contact = contact;
        if (contact.state !== 'none') {
          log(`Hộp thư: ${item.company} ${contact.state === 'replied' ? 'đã trả lời' : 'đã nộp'} ${contact.date}.`);
          if (item.stage !== 'sent') Object.assign(item, {stage: 'sent', why: 'Bạn đã liên hệ công ty này'});
        }
      }
    } catch (error) {if (error instanceof LimitError) limited = true;run.notes.push('Chưa tra được hộp thư: ' + error.message);}
  }
  // A post that closes within three days cannot wait for tomorrow's run.
  const soon = today(now + 3 * 864e5), urgent = item => !!item.deadline && item.deadline <= soon;
  const chosen = fit.filter(toWrite).sort((a, b) => Number(urgent(b)) - Number(urgent(a))).slice(0, config.toiDaHoSo);
  await pool(4, chosen, async item => {item.background = await checkCompany(item.company, config.model.cham).catch(error => ({identified: false, about: 'Chưa tra được: ' + error.message, level: 'unknown', concerns: []}));});
  for (const item of chosen.filter(row => row.background.level === 'avoid' && !row.forced)) Object.assign(item, {stage: 'low', why: 'Có phản ánh xấu: ' + item.background.concerns[0].claim});

  let sent = 0;
  const results = await pool(3, chosen.filter(toWrite), async item => {
    if (limited) throw new LimitError('đã hết lượt');
    const {pack, issues, review, passed, round} = await writePack({job: {...item.post, sourceName: sourceName(item.source)}, result: item, profile, facts, models: config.model});
    const name = shortName(item.company), folder = item.folder || `ho-so/${day}_${name}_${slug(item.title).slice(0, 40).replace(/-+$/, '')}`, cv = `${folder}/${slug(profile.nguoi.ten).replaceAll('-', '_')}_CV_${name}.pdf`;
    fs.mkdirSync(file(folder), {recursive: true});
    const page = await renderCv(pack, profile, item.language, file(cv), file(folder, 'xem-truoc.png')), body = letterText(pack.letter) + '\n' + signature(profile, item.language);
    fs.writeFileSync(file(folder, 'thu.txt'), `Tới: ${item.apply.email || '(nộp qua trang tuyển dụng)'}\nTiêu đề: ${pack.letter.subject}\n\n${body}\n${pack.zalo ? '\n--- Tin nhắn Zalo ---\n' + pack.zalo + '\n' : ''}`);
    Object.assign(item, {folder, cv, subject: pack.letter.subject, letter: body, zalo: pack.zalo, passed, checks: {issues, unsupported: review.unsupported, fixes: passed ? [] : [...review.fixes].sort((a, b) => Number(b.must) - Number(a.must)).map(row => row.text), cv: review.cv, letter: review.letter, round, height: page.height}, stage: 'ready', told: '', tries: (item.tries || 0) + 1, readyAt: new Date().toISOString()});
    writeJson(path.join(folder, 'danh-gia.json'), {pack: page.pack, checks: item.checks, score: item.score, requirements: item.requirements});
    save();
    return item;
  });
  results.forEach(({value, error}) => {
    if (value) {run.ready++;log(`Hồ sơ xong: ${value.title} · ${value.company} · CV ${value.checks.cv}/10, thư ${value.checks.letter}/10${value.passed ? '' : ', CHƯA QUA VÒNG SOÁT'}.`);}
    else {if (error instanceof LimitError) limited = true;else run.notes.push('Chưa soạn xong một hồ sơ: ' + error.message);log('Lỗi khi soạn hồ sơ: ' + error.message);}
  });
  // Also picks up drafts that an earlier run could not leave in Gmail.
  const letters = mail && !limited ? Object.values(jobs).filter(item => mine(item) && item.stage === 'ready' && item.apply.method === 'email' && item.passed && !item.draft && fs.existsSync(file(item.cv))) : [];
  (await pool(2, letters, async item => {
    const message = {to: item.apply.email, subject: item.subject, text: item.letter, html: mailHtml(item.letter), files: [file(item.cv)]};
    if (mayAutoSend(config, item, sent)) {sent++;await sendNow(message, [item.apply.email], config.model.mail);Object.assign(item, {stage: 'sent', decidedAt: new Date().toISOString(), auto: true});}
    else item.draft = await createDraft(message, config.model.mail);
    save();
  })).forEach(({error}, i) => {
    if (error) {run.notes.push(`Chưa để được thư nháp cho ${letters[i].company}: ${error.message}`);log(`Chưa để được thư nháp cho ${letters[i].company}: ${error.message}`);}
    else log(letters[i].auto ? `Đã tự gửi tới ${letters[i].company}.` : `Đã để nháp trong Gmail: ${letters[i].company}.`);
  });
  if (limited) run.notes.push('AI đã hết lượt dùng, phần còn lại chạy ở lần sau.');

  // Say it once, as soon as it is true. A message that could not be sent stays unmarked and goes out next time.
  if (tell) {
    const due = [...Object.values(jobs).filter(item => mine(item) && item.stage === 'ready' && !item.told).map(item => ['ready', item, () => {item.told = new Date().toISOString();}]),
      ...Object.values(jobs).filter(item => item.contact?.state === 'replied' && !item.toldReply && item.stage === 'sent').map(item => ['reply', item, () => {item.toldReply = true;}]),
      ...Object.values(jobs).filter(item => item.asked && mine(item) && ['low', 'near'].includes(item.stage) && item.requirements).map(item => ['score', item, () => {item.asked = false;}])];
    for (const [kind, item, done] of due) {
      try {await tell(kind, item);done();save();}
      catch (error) {run.notes.push('Chưa nhắn được cho bạn: ' + error.message);log('Chưa nhắn được: ' + error.message);}
    }
    if (extra.leads.some(item => item.good)) await tell('leads', extra.leads.filter(item => item.good)).catch(error => run.notes.push('Chưa nhắn được cho bạn: ' + error.message));
  }

  // Old rejected posts only keep what is needed to recognise them again.
  const old = new Date(now - 45 * 864e5).toISOString();
  for (const item of Object.values(jobs)) if (item.at < old && !['ready', 'sent'].includes(item.stage)) {delete item.post;delete item.requirements;}
  if (!only) state.runs = [...state.runs, run].slice(-400);
  save();
  return {state, run, facts, dropped, gaps: skillGaps(Object.values(jobs), new Date(now - 60 * 864e5).toISOString())};
}
