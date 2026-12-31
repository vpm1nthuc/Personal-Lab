import { MODES, DAILY_START, dayKey, dailySeed, newBoard, start, flag, reveal, hint, snapshot, restore } from './engine.js';
import { FALLBACK } from './fallback.js';

const $ = selector => document.querySelector(selector);
const key = 'tram-do-v1';
let stored;
try { stored = JSON.parse(localStorage.getItem(key)); } catch {}
const records = Object.fromEntries(Object.keys(MODES).map(mode => {
  const data = stored?.records?.[mode];
  return [mode, {
    wins: Number.isInteger(data?.wins) && data.wins >= 0 ? data.wins : 0,
    best: Number.isFinite(data?.best) && data.best > 0 ? data.best : null,
  }];
}));
const sessions = {};
let dailyDone = typeof stored?.dailyDone === 'string' ? stored.dailyDone : '';
let daily = stored?.daily === true;
let depth = Object.hasOwn(MODES, stored?.depth) ? stored.depth : 'easy';
let activeDay, board, seconds, startedAt, hints, highlight, active, buttons;
let marking = false, muted = stored?.muted !== false, audio;

function format(milliseconds) {
  const s = Math.floor(milliseconds / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
const elapsed = () => seconds + (startedAt === null ? 0 : Math.max(0, Date.now() - startedAt));
const sessionKey = () => daily ? 'daily' : depth;
const status = (text, tone = '') => {
  $('#status').textContent = text;
  $('#status').dataset.tone = tone;
};
function capture() {
  sessions[sessionKey()] = { board: snapshot(board), time: elapsed(), hints, day: activeDay };
}
function save() {
  capture();
  try { localStorage.setItem(key, JSON.stringify({ records, sessions, dailyDone, daily, depth, muted })); } catch {}
}
function pause() {
  seconds = elapsed();
  startedAt = null;
}
function resume() {
  if (startedAt === null && board.phase === 'playing' && !document.hidden && !$('#dialog').open) startedAt = Date.now();
}
function summary() {
  const record = records[depth];
  $('#record').textContent = daily
    ? dailyDone === activeDay ? '✓ Đã hoàn thành thử thách ngày.' : 'Mọi người chơi cùng một bàn theo ngày Việt Nam.'
    : record.wins + ' ván thắng · Kỷ lục không dùng Sonar: ' + (record.best === null ? '—' : format(record.best));
}
function openSession(fresh = false) {
  activeDay = dayKey();
  const mode = daily ? 'medium' : depth;
  const saved = fresh ? null : sessions[sessionKey()] || stored?.sessions?.[sessionKey()];
  const valid = saved?.board?.modeKey === mode && (!daily || saved.day === activeDay);
  board = valid && restore(saved.board) || newBoard(mode);
  seconds = valid && board.layout && Number.isFinite(saved.time) && saved.time >= 0 ? saved.time : 0;
  hints = valid && board.layout && Number.isInteger(saved.hints) && saved.hints >= 0 ? saved.hints : 0;
  startedAt = null;
  marking = false;
  highlight = null;
  active = daily ? DAILY_START : 0;
  const grid = $('#board');
  grid.style.setProperty('--columns', board.mode.size);
  grid.setAttribute('aria-label', 'Lưới dò mìn ' + board.mode.size + ' nhân ' + board.mode.size);
  buttons = Array.from({ length: board.mode.size ** 2 }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cell';
    button.dataset.index = i;
    return button;
  });
  grid.replaceChildren(...buttons);
  $('#depth').value = depth;
  $('#depth-field').hidden = daily;
  $('#daily-date').hidden = !daily;
  $('#daily-date').textContent = 'Bàn ngày ' + activeDay.split('-').reverse().join('/');
  $('#reset').textContent = daily ? 'Chơi lại' : 'Ván mới';
  $('#daily').setAttribute('aria-pressed', String(daily));
  $('#free').setAttribute('aria-pressed', String(!daily));
  soundButton();
  if (board.phase === 'ready') status(daily ? 'Mở ô phát sáng ◉ để bắt đầu bàn ngày.' : 'Chạm một ô để bắt đầu. Vùng xung quanh lần mở đầu luôn an toàn.');
  if (board.phase === 'playing') status('Đã khôi phục ván. Đọc các số để tìm ô an toàn.');
  if (board.phase === 'won') status('Rà sạch khu vực! Hoàn thành trong ' + format(seconds) + '.', 'win');
  if (board.phase === 'lost') status('Đã chạm mìn. Chọn chơi lại để bắt đầu ván khác.', 'loss');
  paint();
  resume();
  save();
}
function changeSession(update) {
  pause();
  save();
  update();
  openSession();
}
function coords(i) {
  return 'hàng ' + (Math.floor(i / board.mode.size) + 1) + ', cột ' + (i % board.mode.size + 1);
}
function paint() {
  const done = board.phase === 'won' || board.phase === 'lost';
  const safe = buttons.length - board.mode.count;
  for (const [i, button] of buttons.entries()) {
    const tile = board.opened.has(i);
    const mine = Boolean(done && board.layout?.mines.has(i));
    const wrong = done && board.flags.has(i) && !mine;
    const flagged = !wrong && (board.flags.has(i) || board.phase === 'won' && mine);
    const glow = daily && board.phase === 'ready' && i === DAILY_START;
    const clue = tile ? board.layout.clues[i] : 0;
    button.className = [
      'cell', tile && 'open', mine && 'mine', flagged && 'flag', wrong && 'wrong',
      i === board.exploded && 'exploded', glow && 'start',
      highlight?.index === i && 'signal', highlight?.sources.includes(i) && 'evidence',
    ].filter(Boolean).join(' ');
    let label = 'chưa mở';
    let symbol = '';
    if (tile) { label = clue ? clue + ' mìn kề' : 'trống'; symbol = clue || ''; }
    if (mine) { label = 'mìn'; symbol = '✹'; }
    if (flagged) { label = 'đã cắm cờ'; symbol = '⚑'; }
    if (wrong) { label = 'cờ sai'; symbol = '×'; }
    if (i === board.exploded) { label = 'mìn trúng'; symbol = '✹'; }
    if (glow) { label = 'bắt đầu thử thách ngày'; symbol = '◉'; }
    if (highlight?.index === i) label += ', được Sonar đánh dấu';
    if (glow) {
      if (!button.querySelector('span')) {
        const icon = document.createElement('span');
        icon.textContent = symbol;
        button.replaceChildren(icon);
      }
    } else if (button.querySelector('span') || button.textContent !== String(symbol)) button.textContent = symbol;
    button.dataset.clue = String(clue);
    button.tabIndex = i === active ? 0 : -1;
    button.setAttribute('aria-label', coords(i) + ', ' + label);
  }
  $('#mine-count').textContent = board.phase === 'won' ? 0 : board.mode.count - board.flags.size;
  $('#progress').textContent = board.opened.size + '/' + safe;
  $('#timer').textContent = format(elapsed());
  $('#dig').setAttribute('aria-pressed', String(!marking));
  $('#mark').setAttribute('aria-pressed', String(marking));
  $('#sonar').disabled = board.phase !== 'playing';
  summary();
}
function soundButton() {
  $('#sound').setAttribute('aria-pressed', String(!muted));
  $('#sound').setAttribute('aria-label', muted ? 'Bật âm thanh' : 'Tắt âm thanh');
}
function ring(notes) {
  if (muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    audio.resume().catch(() => {});
    notes.forEach((hz, i) => {
      const t = audio.currentTime + i * .075, node = audio.createOscillator(), gain = audio.createGain();
      node.frequency.value = hz;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(.07, t + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .17);
      node.connect(gain).connect(audio.destination);
      node.start(t);
      node.stop(t + .18);
    });
  } catch {}
}
function act(index, setFlag = marking) {
  const first = board.phase === 'ready';
  if (first && (setFlag || daily && index !== DAILY_START)) {
    status(daily ? 'Chuyển sang Mở ô và chọn ô phát sáng ◉.' : 'Chọn Mở ô để bắt đầu rà khu vực.');
    return;
  }
  const before = board.opened.size;
  let changed;
  if (first) {
    const seed = daily ? dailySeed(activeDay) : (Math.random() * 0x100000000) >>> 0;
    changed = start(board, index, seed, FALLBACK[board.modeKey][index]);
    if (!changed) { status('Chưa thể tạo bàn. Thử mở lại ô này.'); return; }
    resume();
  } else changed = (setFlag ? flag : reveal)(board, index);
  if (!changed) {
    if (!setFlag && board.flags.has(index) && board.phase === 'playing') status('Ô đang cắm cờ. Dùng Cắm cờ để bỏ dấu trước khi mở.');
    return;
  }
  highlight = null;
  if (board.phase === 'won') {
    pause();
    if (daily) dailyDone = activeDay;
    else {
      const record = records[depth];
      record.wins++;
      if (!hints) record.best = Math.min(record.best ?? Infinity, Math.max(seconds, 1));
    }
    status('Rà sạch khu vực! Hoàn thành trong ' + format(seconds) + '.', 'win');
    ring([415, 554, 659, 830]);
  } else if (board.phase === 'lost') {
    pause();
    status('Đã chạm mìn ở ' + coords(board.exploded) + '. Các dấu × là cờ đặt sai.', 'loss');
    ring([240, 150]);
  } else if (setFlag) {
    status(board.flags.has(index) ? 'Đã cắm cờ tại ' + coords(index) + '.' : 'Đã bỏ cờ tại ' + coords(index) + '.');
    ring([390]);
  } else {
    status('Đã mở ' + (board.opened.size - before) + ' ô an toàn.');
    ring([520]);
  }
  paint();
  save();
}
function showDialog(title, body) {
  pause();
  save();
  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = body;
  $('#dialog').showModal();
}
$('#dialog').addEventListener('close', resume);
$('#help').onclick = () => showDialog('Cách chơi Trạm Dò', '<ol><li>Mở hết ô an toàn để thắng. Số trên ô cho biết số mìn kề ô đó, tính cả đường chéo.</li><li>Dùng Cắm cờ khi chắc chắn một ô có mìn. Trên máy tính có thể dùng chuột phải hoặc phím F.</li><li>Khi một số có đủ cờ xung quanh, chạm vào số để mở nhanh các ô còn lại. Cờ đặt sai vẫn có thể làm trúng mìn.</li><li>Sonar viền vàng ô có thể xử lý và viền xanh các số làm căn cứ. Ván dùng Sonar vẫn tính thắng, còn kỷ lục thời gian dành cho ván tự giải.</li></ol>');
$('#dig').onclick = () => { marking = false; paint(); };
$('#mark').onclick = () => { marking = true; paint(); };
$('#sound').onclick = () => { muted = !muted; soundButton(); ring([520]); save(); };
$('#depth').onchange = event => changeSession(() => { depth = event.target.value; });
$('#daily').onclick = () => { if (!daily || activeDay !== dayKey()) changeSession(() => { daily = true; }); };
$('#free').onclick = () => { if (daily) changeSession(() => { daily = false; }); };
$('#reset').onclick = () => {
  if (board.phase !== 'playing') { openSession(true); return; }
  showDialog('Bắt đầu lại?', '<p>Tiến độ ván đang chơi sẽ được thay thế.</p><button id="confirm-reset" type="button">Bắt đầu lại</button>');
  $('#confirm-reset').onclick = () => { $('#dialog').close(); openSession(true); };
};
$('#sonar').onclick = () => {
  highlight = hint(board);
  if (!highlight) { status('Sonar chưa tìm được nước mới từ các số hiện có. Kiểm tra các cờ và ô đã mở.'); return; }
  hints++;
  const action = { open: 'Có thể mở ô', flag: 'Có mìn, hãy cắm cờ', unflag: 'Ô này an toàn, hãy bỏ cờ' }[highlight.action];
  status(action + ' tại ' + coords(highlight.index) + '. Viền xanh đánh dấu các số dùng để suy luận.', 'hint');
  paint();
  ring([640, 820]);
  save();
};
function activeIndex(target) {
  const cell = target.closest('.cell');
  return cell ? Number(cell.dataset.index) : -1;
}
$('#board').onclick = event => {
  const index = activeIndex(event.target);
  if (index >= 0) act(index);
};
$('#board').oncontextmenu = event => {
  const index = activeIndex(event.target);
  if (index >= 0) { event.preventDefault(); act(index, true); }
};
$('#board').addEventListener('focusin', event => {
  const index = activeIndex(event.target);
  if (index < 0 || index === active) return;
  buttons[active].tabIndex = -1;
  active = index;
  buttons[active].tabIndex = 0;
});
$('#board').onkeydown = event => {
  const index = activeIndex(event.target);
  if (index < 0) return;
  if (event.key.toLowerCase() === 'f') { event.preventDefault(); act(index, true); return; }
  const width = board.mode.size;
  const next = {
    ArrowLeft: index % width ? index - 1 : index,
    ArrowRight: index % width < width - 1 ? index + 1 : index,
    ArrowUp: index - width, ArrowDown: index + width,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  buttons[next]?.focus();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); save(); }
  else resume();
});
window.addEventListener('pagehide', () => { pause(); save(); });
window.addEventListener('pageshow', resume);
setInterval(() => {
  if (startedAt !== null) { $('#timer').textContent = format(elapsed()); save(); }
}, 1000);
openSession();
