// The watcher: stays open while the computer is on and runs what is due. Silent when nothing matters.
import {checkHome, loadConfig, lock, repoRoot} from './core/home.mjs';
import {hubReady} from './connect/hub.mjs';
import {beat, clearStop, leave, mustStop, running} from './core/watch.mjs';
import {logger, routine} from './core/work.mjs';

process.chdir(repoRoot);checkHome();
const log = logger(), once = process.argv.includes('--mot-lan'), minute = 60e3;
let stop = false;
for (const name of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(name, () => {stop = true;log('Đang dừng sau việc hiện tại.');});
if (!once && running()) {console.log('Trợ lý đã chạy sẵn ở nền.');process.exit(0);}
clearStop();
log(`Trợ lý đang trực. Gmail và lịch ${hubReady() ? 'đã nối' : 'chưa nối'}.`);

/** Two programs must never edit the same records, so each turn takes the lock and gives it back. */
async function locked(work) {
  let release;
  try {release = lock();} catch {return false;}
  try {await work();return true;} catch (error) {log('Lỗi: ' + error.message);return true;} finally {release();}
}
do {
  const config = loadConfig();
  if (!once) beat();
  if (!stop) await locked(() => routine({config, log}));
  // Sleep in short steps, so closing the program does not take a minute.
  for (let left = once ? 0 : minute; left > 0 && !stop && !mustStop(); left -= 1000) await new Promise(done => setTimeout(done, 1000));
} while (!stop && !once && !mustStop());
if (!once) leave();
clearStop();
