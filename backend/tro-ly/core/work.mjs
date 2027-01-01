// One place that runs the jobs, whoever asked: the command line or the watcher.
import fs from 'node:fs';
import {usesFree} from '../ai/ai.mjs';
import {loadState, runCareer} from '../jobs/career.mjs';
import {loadProfile} from '../jobs/facts.mjs';
import {file, readJson, today, writeJson} from './home.mjs';
import {runIncome} from '../news/income.mjs';
import {mailMe} from '../connect/mail.mjs';
import {runRadar} from '../news/radar.mjs';
import {labView, reportMail, saveLab, statsMail} from '../jobs/report.mjs';
import {hide} from './secrets.mjs';
import {buildReport, due, saveReport} from '../news/stats.mjs';

export function logger() {
  fs.mkdirSync(file('nhat-ky'), {recursive: true});
  return line => {const row = `[${new Date().toLocaleTimeString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'})}] ${hide(line)}`;console.log(row);fs.appendFileSync(file('nhat-ky', today() + '.log'), row + '\n');};
}

/** Everything new goes out as one mail to the user. Nothing new means no mail. */
export const teller = config => config.emailBaoCao ? news => mailMe(reportMail({...news, ready: news.ready.map(item => ({...item, draftUrl: item.draft?.url || ''}))}), loadProfile().nguoi.email, config.model.mail) : null;

/** lab.json feeds the page. */
export async function publish({career = null, radar, income, config, log}) {
  const last = readJson('lab.json', null), nothing = {state: loadState(), run: {at: '', sources: [], found: 0, scored: 0, ready: 0, notes: []}, facts: [], dropped: [], gaps: []};
  const fresh = labView(career || nothing, radar ?? last?.radar ?? null, config, income ?? last?.income ?? null);
  // Without a new search, the last run's report and evidence stay on the page.
  const view = career || !last ? fresh : {...fresh, run: last.run, facts: last.facts, dropped: last.dropped, gaps: last.gaps, screened: last.screened};
  saveLab(view);
  return view;
}

export async function sendReport(kind, range, {config, log}) {
  const report = await buildReport(kind, {...(range ? {range} : {}), github: loadProfile().nguoi.github}), picture = await saveReport(report);
  if (config.emailBaoCao) await mailMe(statsMail(report, picture), loadProfile().nguoi.email, config.model.mail);
  log(`Đã lập bảng thống kê ${kind === 'week' ? 'tuần' : 'tháng'} từ ${report.from}.`);
  return report;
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
    reported = !!await attempt('Thống kê', () => sendReport(item.kind, {from: item.from, to: item.to}, {config, log})) || reported;
  }
  if (career || radar || income || reported) await publish({career, radar, income, config, log});
  return problems;
}
