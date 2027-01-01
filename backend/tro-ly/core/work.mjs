// One place that runs the jobs, whoever asked: the command line, the watcher or a message in the chat.
import fs from 'node:fs';
import {readImage, usesFree} from '../ai/ai.mjs';
import {addPost, loadState, runCareer} from '../jobs/career.mjs';
import {loadProfile} from '../jobs/facts.mjs';
import {hub, hubReady} from '../connect/hub.mjs';
import {file, readJson, today, writeJson} from './home.mjs';
import {runIncome} from '../news/income.mjs';
import {jobFromText} from '../jobs/leads.mjs';
import {mailMe} from '../connect/mail.mjs';
import {runRadar} from '../news/radar.mjs';
import {labView, reportMail, saveLab} from '../jobs/report.mjs';
import {hide} from './secrets.mjs';
import {createReader, readPosting} from '../jobs/sources.mjs';
import {buildReport, due, saveReport} from '../news/stats.mjs';
import {chatReady, download, say, scoreCard, sendJob, sendPhoto, shortKey} from '../connect/telegram.mjs';

const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function logger() {
  fs.mkdirSync(file('nhat-ky'), {recursive: true});
  return line => {const row = `[${new Date().toLocaleTimeString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'})}] ${hide(line)}`;console.log(row);fs.appendFileSync(file('nhat-ky', today() + '.log'), row + '\n');};
}

/** The moment something is worth reading, it goes to the chat. Without a chat, only finished sets go out, by mail. */
export function teller(config) {
  if (chatReady()) return async (kind, item) => {
    if (kind === 'ready') await sendJob(item);
    else if (kind === 'score') {const card = scoreCard(item, config.nguong);await say(card.html, card.rows);}
    else if (kind === 'reply') await say(`<b>${esc(item.company)} đã trả lời</b>\n${esc(item.contact.note)}\nMở Gmail để đọc thư.`);
    else if (kind === 'leads') await say(`<b>${item.length} bài có vẻ hợp, trang đăng không cho đọc tự động</b>\n\n${item.slice(0, 8).map(row => `• <a href="${esc(row.url).replaceAll('"', '&quot;')}">${esc(row.title.slice(0, 140))}</a>\n  ${esc(row.via)}`).join('\n')}\n\nMở bài nào thấy được thì chép nội dung hoặc chụp ảnh gửi vào đây, tôi chấm và soạn hồ sơ.`);
  };
  return config.emailBaoCao ? async (kind, item) => {if (kind === 'ready') await mailMe(reportMail([{...item, draftUrl: item.draft?.url || ''}]), loadProfile().nguoi.email, config.model.mail);} : null;
}

/** lab.json feeds the page; the two short notes let the chat answer while this computer is off. */
export async function publish({career = null, radar, income, config, log}) {
  const last = readJson('lab.json', null), nothing = {state: loadState(), run: {at: '', sources: [], found: 0, scored: 0, ready: 0, notes: []}, facts: [], dropped: [], gaps: []};
  const fresh = labView(career || nothing, radar ?? last?.radar ?? null, config, income ?? last?.income ?? null);
  // Without a new search, the last run's report and evidence stay on the page.
  const view = career || !last ? fresh : {...fresh, run: last.run, facts: last.facts, dropped: last.dropped, gaps: last.gaps, screened: last.screened};
  saveLab(view);
  if (hubReady()) {
    const viec = view.ready.length ? '<b>Đang chờ bạn</b>\n\n' + view.ready.slice(0, 12).map(item => `<b>${item.score.toFixed(1)}</b> · ${esc(item.title)}\n${esc(item.company)}${item.deadline ? ' · hạn ' + item.deadline.split('-').reverse().join('/') : ''}${item.draftUrl ? `\n<a href="${esc(item.draftUrl)}">Bản nháp trong Gmail</a>` : ''}`).join('\n\n') : '';
    const tin = view.radar?.items?.length ? `<b>${esc(view.radar.headline)}</b>\n${view.radar.date.split('-').reverse().join('/')}\n\n${esc(view.radar.overview)}\n\n${view.radar.items.slice(0, 4).map(item => `• <a href="${esc(item.url)}">${esc(item.title)}</a>\n${esc(item.why)}`).join('\n\n')}${view.radar.learn.length ? '\n\n<b>Nên học:</b> ' + esc(view.radar.learn.map(item => item.topic + ' (' + item.firstStep + ')').join('; ')) : ''}` : '';
    await hub('note', {viec, tin}).catch(error => log(error.message));
  }
  return view;
}

export async function sendReport(kind, range, {log}) {
  const report = await buildReport(kind, {...(range ? {range} : {}), github: loadProfile().nguoi.github}), picture = await saveReport(report);
  if (chatReady()) await sendPhoto(picture, `<b>${kind === 'week' ? 'Thống kê tuần' : 'Thống kê tháng'}</b>\n${report.points.map(esc).join('\n')}`.slice(0, 1020));
  log(`Đã lập bảng thống kê ${kind === 'week' ? 'tuần' : 'tháng'} từ ${report.from}.`);
  return report;
}

/** Turns one message from the chat into a job. Photos are read by the free model; links go through the same polite reader as the search. */
async function toJob(item) {
  if (item.type === 'photo') {
    const image = await readImage(await download(item.file), item.text || '');
    if (!image.isJob || image.text.length < 80) throw Error('Ảnh này không đọc ra tin tuyển dụng. Bạn chụp rõ hơn hoặc dán chữ giúp tôi.');
    return jobFromText([item.text, image.text].filter(Boolean).join('\n'), {at: item.at});
  }
  if (item.type === 'link') {
    try {const page = await createReader({wait: 500})(item.url);return readPosting(page.body, item.url, 'chat');}
    catch (error) {throw Error(`Trang này không cho đọc tự động (${error.message}). Bạn chép nội dung tin gửi vào đây.`);}
  }
  return jobFromText(item.text, {at: item.at});
}

/** Long posts arrive in pieces; the pieces follow each other in the queue. */
export function joinParts(items) {
  const out = [];
  for (const item of items) {
    const last = out.at(-1);
    if (item.type === 'more' && last?.type === 'post') {last.text += item.text;last.ids.push(item.id);}
    else out.push({...item, type: item.type === 'more' ? 'post' : item.type, ids: [item.id]});
  }
  return out;
}

/** Works through what the chat collected. Every item is confirmed only after its result is saved. */
export async function handleQueue(items, {config, log}) {
  const done = [], tell = teller(config), state = loadState(), only = new Set(), jobs = Object.values(state.jobs), notice = text => chatReady() ? say(text).catch(error => log(error.message)) : Promise.resolve();
  let scan = false;const reports = [];
  for (const item of joinParts(items)) {
    try {
      if (item.type === 'decision') {
        const job = jobs.find(row => item.draft ? row.draft?.id === item.draft : shortKey(row.key) === item.job);
        if (!job) log('Không tìm thấy hồ sơ của một nút đã bấm.');
        else if (item.decision === 'write') {job.forced = true;only.add(job.key);if (!job.post) await notice('Tin này đã cũ, nội dung không còn. Bạn gửi lại tin giúp tôi.');}
        else Object.assign(job, {stage: item.decision, decidedAt: item.at}, item.decision === 'sent' ? {contact: job.contact?.state === 'replied' ? job.contact : {state: 'sent', date: today(Date.parse(item.at)), note: ''}} : {});
      } else if (item.type === 'scan') scan = true;
      else if (item.type === 'report') reports.push(item.period === 'month' ? 'month' : 'week');
      else {
        const job = addPost(state, await toJob(item));
        if (job.stage === 'sent') await notice(`Bạn đã nộp tin này rồi: ${esc(job.title)}, ${esc(job.company)}.`);
        else if (job.stage === 'skipped') {job.stage = 'low';only.add(job.key);}
        else {job.told = '';only.add(job.key);}
      }
    } catch (error) {log('Việc từ chat chưa xong: ' + error.message);await notice(esc(hide(error.message)));}
    done.push(...item.ids);
  }
  writeJson('trang-thai.json', state);
  let career = null;
  if (only.size) {
    const {run} = await runCareer({config, log, mail: true, state, search: false, only, tell});
    if (run.notes.length) await notice(esc(hide(run.notes.join('\n')).slice(0, 900)));
  }
  if (scan) {
    career = await runCareer({config, log, mail: true, tell});
    if (!career.run.ready) await notice(`Đã đọc ${career.run.found} tin mới, chấm ${career.run.scored} tin. Chưa tin nào đạt ${config.nguong}/10.`);
  }
  for (const kind of new Set(reports)) await sendReport(kind, null, {log}).catch(error => notice('Chưa lập được thống kê: ' + esc(hide(error.message))));
  await publish({career, config, log});
  return done;
}

/** What is due by the clock while the computer is on. Quiet unless there is something to show. */
export async function routine({config, log, now = Date.now()}) {
  const book = readJson('lich-chay.json', {}), problems = [], mark = change => {Object.assign(book, change);writeJson('lich-chay.json', book);};
  const attempt = async (name, work) => {try {return await work();} catch (error) {log(`${name} chưa xong: ${error.message}`);problems.push(name);return null;}};
  let career = null, radar, income;
  // Without a free AI every search would spend the user's Claude plan, so it runs once a day at most.
  const every = usesFree('cham', config) ? config.quetMoiGio : Math.max(24, config.quetMoiGio);
  if (config.quetMoiGio > 0 && now - (book.career || 0) >= every * 36e5) {
    // Marked first: a run that fails waits for its next turn instead of trying every minute.
    mark({career: now});career = await attempt('Tìm việc', () => runCareer({config, log, mail: true, tell: teller(config)}));
  }
  // Once a day; a failed try is repeated after two hours, because free limits come back.
  if (config.radar && book.radar !== today(now) && now - (book.radarTry || 0) >= 2 * 36e5) {
    mark({radarTry: now});
    radar = await attempt('Radar', () => runRadar({config, log, gaps: career?.gaps || readJson('lab.json', {}).gaps || []})) || undefined;
    if (radar) mark({radar: today(now)});
  }
  if (config.ngachThuNhap && now - (book.income || 0) >= 20 * 36e5) {mark({income: now});income = await attempt('Ngách thu nhập', () => runIncome({config, log, now})) || undefined;}
  let reported = false;
  for (const item of due(now, book.reports)) {
    if (!(item.kind === 'week' ? config.thongKeTuan : config.thongKeThang)) continue;
    mark({reports: {...book.reports, [item.kind]: item.from}});
    reported = !!await attempt('Thống kê', () => sendReport(item.kind, {from: item.from, to: item.to}, {log})) || reported;
  }
  if (career || radar || income || reported) await publish({career, radar, income, config, log});
  return problems;
}
