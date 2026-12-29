// Personal Lab agent. node agent/run.mjs [all|career|radar|income] [--khong-thu]
// --khong-thu: leave Gmail alone, only write files. Private data stays in the folder set by LAB_AGENT_HOME.
import fs from 'node:fs';
import {loadState, runCareer} from './lib/career.mjs';
import {checkHome, file, loadConfig, lock, readJson, repoRoot, today} from './lib/home.mjs';
import {loadProfile} from './lib/facts.mjs';
import {runIncome} from './lib/income.mjs';
import {sendMail} from './lib/mail.mjs';
import {runRadar} from './lib/radar.mjs';
import {labView, reportMail, saveLab} from './lib/report.mjs';

const args = process.argv.slice(2), what = args.find(item => !item.startsWith('--')) || 'all', mail = !args.includes('--khong-thu'), wants = name => what === 'all' || what === name;
if (!['all', 'career', 'radar', 'income'].includes(what)) {console.error('Dùng: node agent/run.mjs [all|career|radar|income] [--khong-thu]');process.exit(2);}
process.chdir(repoRoot);checkHome();
const config = loadConfig(), day = today(), started = Date.now(), logFile = file('nhat-ky', day + '.log');
fs.mkdirSync(file('nhat-ky'), {recursive: true});
const log = line => {const row = `[${new Date().toLocaleTimeString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'})}] ${line}`;console.log(row);fs.appendFileSync(logFile, row + '\n');};
/** One failing part must not cost the user the others. */
const attempt = async (name, work, fallback) => {try {return await work();} catch (error) {log(`${name} chưa xong: ${error.message}`);problems.push(`${name}: ${error.message}`);return fallback;}};
const problems = [];

const release = lock();
try {
  const last = readJson('lab.json', null);
  const [career, income] = await Promise.all([
    wants('career') ? attempt('Tìm việc', () => runCareer({config, log, mail}), null) : null,
    wants('income') && config.ngachThuNhap ? attempt('Ngách thu nhập', () => runIncome({config, log}), last?.income || null) : last?.income || null,
  ]);
  // The digest also suggests what to learn from the job posts, so it comes after them.
  const radar = wants('radar') && config.radar ? await attempt('Radar', () => runRadar({config, log, gaps: career?.gaps || last?.gaps || []}), last?.radar || null) : last?.radar || null;
  const nothing = {state: loadState(), run: {at: '', sources: [], found: 0, scored: 0, ready: 0, notes: []}, facts: [], dropped: [], gaps: []};
  const view = !career && last?.format ? {...last, radar, income, generatedAt: new Date().toISOString()} : labView(career || nothing, radar, config, income);
  view.run = {...view.run, notes: [...view.run.notes.filter(note => career || !/chưa xong/.test(note)), ...problems.map(line => line + ' (chưa xong)')]};
  saveLab(view);
  if (mail && what === 'all' && config.emailBaoCao) {
    const me = loadProfile().nguoi.email, since = new Date(started).toISOString(), isNew = item => (item.readyAt || item.at || '') >= since;
    const report = reportMail(view, day, isNew);
    if (view.ready.some(isNew) || view.near.some(isNew) || radar?.date === day || problems.length) {
      await attempt('Email báo cáo', async () => {
        const reply = await sendMail({to: me, ...report}, [me], config.model.mail);
        log('Đã gửi email báo cáo cho bạn. ' + reply.url);
      }, null);
    }
  }
  log(`Xong sau ${Math.round((Date.now() - started) / 1000)} giây.`);
  if (problems.length) process.exitCode = 1;
} catch (error) {log('Dừng: ' + error.message);process.exitCode = 1;}
finally {release();}
