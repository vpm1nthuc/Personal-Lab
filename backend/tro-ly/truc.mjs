// The watcher: stays open while the computer is on, picks up what the chat collected, and runs what is due. Silent when nothing matters.
import {checkHome, loadConfig, lock, repoRoot} from './core/home.mjs';
import {hub, hubReady} from './connect/hub.mjs';
import {chatReady} from './connect/telegram.mjs';
import {beat, clearStop, leave, mustStop, running} from './core/watch.mjs';
import {handleQueue, logger, routine} from './core/work.mjs';

process.chdir(repoRoot);checkHome();
const log = logger(), once = process.argv.includes('--mot-lan'), minute = 60e3;
const tries = new Map();
let stop = false, acks = [], down = 0;
for (const name of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(name, () => {stop = true;log('Đang dừng sau việc hiện tại.');});
if (!once && running()) {console.log('Trợ lý đã chạy sẵn ở nền.');process.exit(0);}
clearStop();
log(`Trợ lý đang trực. Chat ${chatReady() ? 'đã nối' : 'chưa nối'}, trạm Google ${hubReady() ? 'đã nối' : 'chưa nối'}. Đóng cửa sổ này để tắt.`);

/** Two programs must never edit the same records, so each turn takes the lock and gives it back. */
async function locked(work) {
  let release;
  try {release = lock();} catch {return false;}
  try {await work();return true;} catch (error) {log('Lỗi: ' + error.message);return true;} finally {release();}
}
do {
  const config = loadConfig();
  if (!once) beat();
  if (hubReady()) {
    try {
      const {items} = await hub('pull', {ack: acks});acks = [];
      if (down) log('Đã nối lại trạm Google.');down = 0;
      if (items.length) await locked(async () => {
        // An item that keeps failing is given up after five turns instead of being tried every minute for ever.
        items.forEach(item => tries.set(item.id, (tries.get(item.id) || 0) + 1));
        const tired = items.filter(item => tries.get(item.id) > 5);
        if (tired.length) log(`Bỏ ${tired.length} việc từ chat sau 5 lần không xong.`);
        acks = [...tired.map(item => item.id), ...await handleQueue(items.filter(item => !tired.includes(item)), {config, log})];
        await hub('pull', {ack: acks}).then(() => {acks = [];});
      });
    } catch (error) {if (!down++) log(error.message);}
  }
  if (!stop) await locked(() => routine({config, log}));
  // Sleep in short steps, so closing the program does not take a minute. A lost connection is asked less often.
  for (let left = once ? 0 : minute * Math.min(5, 1 + down); left > 0 && !stop && !mustStop(); left -= 1000) await new Promise(done => setTimeout(done, 1000));
} while (!stop && !once && !mustStop());
if (!once) leave();
clearStop();
