// Runs one part now. node backend/tro-ly/run.mjs [all|career|radar|income|week|month] [--khong-thu]
// --khong-thu: leave Gmail and the chat alone, only write files. Private data stays in the folder set by LAB_AGENT_HOME.
import {runCareer} from './jobs/career.mjs';
import {checkHome, loadConfig, lock, readJson, repoRoot} from './core/home.mjs';
import {runIncome} from './news/income.mjs';
import {runRadar} from './news/radar.mjs';
import {buildReport, saveReport} from './news/stats.mjs';
import {loadProfile} from './jobs/facts.mjs';
import {logger, publish, sendReport, teller} from './core/work.mjs';

const args = process.argv.slice(2), what = args.find(item => !item.startsWith('--')) || 'all', quiet = args.includes('--khong-thu'), wants = name => what === 'all' || what === name;
if (!['all', 'career', 'radar', 'income', 'week', 'month'].includes(what)) {console.error('Dùng: node backend/tro-ly/run.mjs [all|career|radar|income|week|month] [--khong-thu]');process.exit(2);}
process.chdir(repoRoot);checkHome();
const config = loadConfig(), log = logger(), started = Date.now();
/** One failing part must not cost the user the others. */
const attempt = async (name, work) => {try {return await work();} catch (error) {log(`${name} chưa xong: ${error.message}`);process.exitCode = 1;return null;}};

const release = lock();
try {
  if (what === 'week' || what === 'month') {
    if (quiet) log('Đã lưu ' + await saveReport(await buildReport(what, {github: loadProfile().nguoi.github})));else await sendReport(what, null, {log});
    await publish({config, log});
  } else {
    const [career, income] = await Promise.all([
      wants('career') ? attempt('Tìm việc', () => runCareer({config, log, mail: !quiet, tell: quiet ? null : teller(config)})) : null,
      wants('income') && config.ngachThuNhap ? attempt('Ngách thu nhập', () => runIncome({config, log})) : null,
    ]);
    // The digest also suggests what to learn from the job posts, so it comes after them.
    const radar = wants('radar') && config.radar ? await attempt('Radar', () => runRadar({config, log, gaps: career?.gaps || readJson('lab.json', {}).gaps || []})) : null;
    await publish({career, radar: radar || undefined, income: income || undefined, config, log});
  }
  log(`Xong sau ${Math.round((Date.now() - started) / 1000)} giây.`);
} catch (error) {log('Dừng: ' + error.message);process.exitCode = 1;}
finally {release();}
