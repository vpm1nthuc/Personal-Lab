import { LEVELS, SPAN, RATES, limitFor, initial, hiddenValues, predict, accuracy, learn, grade, steepest } from './engine.js';

const $ = selector => document.querySelector(selector);
const storageKey = 'day-may-v1';
const colors = { ink: '#1d2b45', orange: '#c8501e', blue: '#1f62b5' };
const rateNames = ['Chậm', 'Vừa', 'Nhanh'];
const knobNames = ['w₁ · chiều ngang', 'w₂ · chiều dọc', 'b · độ lệch'];
const maxEpochs = 1500;
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
const medals = LEVELS.map((_, i) => [1, 2, 3].includes(saved?.medals?.[i]) ? saved.medals[i] : 0);
let stage = Number.isInteger(saved?.stage) && LEVELS[saved.stage] ? saved.stage : 0;
let level, machine, seed, rate = 1, epochs, edits, lastKnob, graded, suggested, frame = null, running = false;

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify({ stage, medals })); } catch {}
}
function say(text, tone = '') {
  $('#feedback').textContent = text;
  $('#feedback').dataset.tone = tone;
}
const percent = value => Math.floor(value * 100 + 1e-9) + '%';
const starText = count => '★'.repeat(count) + '☆'.repeat(3 - count);

function freshMachine(hidden) {
  machine = { hidden, params: level.start && !hidden ? [...level.start] : initial(hidden, seed) };
  epochs = edits = 0;
  lastKnob = null;
  graded = suggested = null;
}
function loadStage(index) {
  stop();
  stage = index;
  level = LEVELS[stage];
  seed = level.seed || 1;
  $('.layout').dataset.learn = String(Boolean(level.learn));
  freshMachine(level.hidden[0]);
  $('#level-name').textContent = 'Bài ' + level.id + ' / ' + LEVELS.length + ' · ' + level.name;
  $('#tip').textContent = level.tip;
  $('#machine').hidden = !level.learn;
  $('#neurons').hidden = !level.hidden[1];
  $('#fresh').hidden = !level.hidden[1];
  makeKnobs();
  say(level.learn ? 'Bấm Học để máy tự sửa trọng số, rồi Chấm bài.' : 'Kéo thanh trượt, rồi Chấm bài khi bài tập đạt ' + percent(level.goal) + '.');
  sync();
  save();
}
function makeKnobs() {
  $('#knobs').replaceChildren(...(level.free || []).map(i => {
    const label = document.createElement('label'), name = document.createElement('span');
    const input = document.createElement('input'), output = document.createElement('output');
    label.className = 'knob';
    name.textContent = knobNames[i];
    const limit = limitFor(0, i);
    Object.assign(input, { type: 'range', min: String(-limit), max: String(limit), step: '0.1', value: '0' });
    input.oninput = () => {
      if (lastKnob !== i) edits++;
      lastKnob = i;
      machine.params[i] = Number(input.value);
      graded = suggested = null;
      sync();
    };
    label.append(name, input, output);
    label.dataset.index = String(i);
    return label;
  }));
}

/** Paints one value per cell, from orange (0) through paper to blue (1). */
const tint = document.createElement('canvas');
function paint(ctx, x, y, size, cells, valueAt) {
  tint.width = tint.height = cells;
  const image = new window.ImageData(cells, cells);
  for (let row = 0; row < cells; row++) for (let col = 0; col < cells; col++) {
    const value = valueAt(((col + .5) / cells * 2 - 1) * SPAN, (1 - (row + .5) / cells * 2) * SPAN);
    const side = value > .5 ? [142, 184, 232] : [244, 172, 134], strength = Math.min(1, Math.abs(value - .5) * 1.7 + .12);
    image.data.set([...side.map(c => 255 + (c - 255) * strength), 255], (row * cells + col) * 4);
  }
  tint.getContext('2d').putImageData(image, 0, 0);
  ctx.drawImage(tint, x, y, size, size);
}
function mark(ctx, { x, y, label }, unit, hollow) {
  const px = (x / SPAN + 1) / 2 * 640, py = (1 - y / SPAN) / 2 * 640;
  ctx.beginPath();
  if (label) ctx.rect(px - unit, py - unit, unit * 2, unit * 2);
  else ctx.arc(px, py, unit * 1.1, 0, 2 * Math.PI);
  ctx.fillStyle = ctx.strokeStyle = label ? colors.blue : colors.orange;
  if (hollow) { ctx.lineWidth = 2; ctx.stroke(); return; }
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
}
function drawField() {
  const ctx = $('#field').getContext('2d'), { params, hidden } = machine, cells = 80, step = 640 / cells;
  paint(ctx, 0, 0, 640, cells, (x, y) => predict(params, hidden, x, y));
  ctx.strokeStyle = '#1d2b4526';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(320, 0); ctx.lineTo(320, 640); ctx.moveTo(0, 320); ctx.lineTo(640, 320);
  ctx.stroke();
  // The boundary runs between neighbouring cells that get different answers.
  const side = [];
  for (let row = 0; row < cells; row++) for (let col = 0; col < cells; col++) {
    side.push(predict(params, hidden, ((col + .5) / cells * 2 - 1) * SPAN, (1 - (row + .5) / cells * 2) * SPAN) - .5);
  }
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let row = 0; row < cells - 1; row++) for (let col = 0; col < cells - 1; col++) {
    const at = row * cells + col, corners = [[0, 0, side[at]], [1, 0, side[at + 1]], [1, 1, side[at + cells + 1]], [0, 1, side[at + cells]]];
    const cuts = [];
    corners.forEach(([ax, ay, a], i) => {
      const [bx, by, b] = corners[(i + 1) % 4];
      if (a > 0 === b > 0) return;
      const t = a / (a - b);
      cuts.push([(col + .5 + ax + (bx - ax) * t) * step, (row + .5 + ay + (by - ay) * t) * step]);
    });
    for (let i = 0; i + 1 < cuts.length; i += 2) { ctx.moveTo(...cuts[i]); ctx.lineTo(...cuts[i + 1]); }
  }
  ctx.stroke();
  if (graded) level.test.forEach(point => mark(ctx, point, 5, true));
  level.train.forEach(point => mark(ctx, point, graded ? 6 : 8.5, false));
  $('#field').setAttribute('aria-label', 'Đường ranh của máy phân đúng ' + percent(accuracy(params, hidden, level.train)) + ' số điểm bài tập.');
}
function drawNetwork() {
  if (!level.learn) return;
  const ctx = $('#network').getContext('2d'), { params, hidden } = machine, from = hidden * 3;
  ctx.clearRect(0, 0, 640, 250);
  const inputs = [[60, 75, 'x'], [60, 175, 'y']], size = hidden > 5 ? 25 : 38;
  const nodes = Array.from({ length: hidden }, (_, i) => [320, 125 + (i - (hidden - 1) / 2) * Math.min(62, 240 / hidden)]);
  const wire = (a, b, weight) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = weight > 0 ? colors.blue : colors.orange;
    ctx.globalAlpha = .25 + Math.min(.7, Math.abs(weight) / 5);
    ctx.lineWidth = .8 + Math.abs(weight) * 1.3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  const end = [560, 125];
  nodes.forEach((node, i) => {
    inputs.forEach((input, j) => wire(input, node, params[i * 3 + j]));
    wire(node, end, params[from + i]);
  });
  if (!hidden) inputs.forEach((input, j) => wire(input, end, params[j]));
  ctx.font = '700 24px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [x, y, name] of inputs) {
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, 2 * Math.PI);
    ctx.fillStyle = colors.ink;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(name, x, y);
  }
  const tile = ([x, y], width, valueAt) => {
    paint(ctx, x - width / 2, y - width / 2, width, 16, valueAt);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - width / 2, y - width / 2, width, width);
  };
  nodes.forEach((node, i) => tile(node, size, (x, y) => (hiddenValues(params, hidden, x, y)[i] + 1) / 2));
  tile(end, 72, (x, y) => predict(params, hidden, x, y));
}

function sync() {
  const { params, hidden } = machine, practice = accuracy(params, hidden, level.train);
  const goal = (id, value, target) => {
    const box = $(id);
    box.innerHTML = (value == null ? '?' : percent(value)) + ' <small>/ ' + percent(target) + '</small>';
    box.dataset.ok = String(value != null && value >= target);
  };
  goal('#practice', practice, level.goal);
  goal('#exam', graded ? graded.exam : null, level.exam);
  const [name, used, limit] = level.neurons ? ['Nơ-ron ẩn', hidden, level.neurons] : level.epochs ? ['Lượt học', epochs, level.epochs] : ['Nút đã chỉnh', edits, level.edits];
  $('#effort-name').textContent = name;
  $('#effort').innerHTML = used + ' <small>/ tối đa ' + limit + '</small>';
  $('#effort').dataset.ok = String(used <= limit && practice >= level.goal);
  $('#neuron-count').textContent = hidden;
  $('#fewer').disabled = running || hidden <= level.hidden[0];
  $('#more').disabled = running || hidden >= level.hidden[1];
  for (const button of $('#rates').querySelectorAll('button')) button.setAttribute('aria-pressed', String(Number(button.dataset.rate) === rate));
  $('#learn').textContent = running ? 'Dừng · ' + epochs : epochs ? 'Học tiếp · ' + epochs : 'Học';
  $('#once').disabled = $('#fresh').disabled = running;
  for (const knob of $('#knobs').children) {
    const index = Number(knob.dataset.index);
    knob.querySelector('input').value = params[index];
    knob.querySelector('output').textContent = params[index].toFixed(1).replace('.', ',');
    knob.dataset.suggested = String(suggested === index);
  }
  $('#submit').disabled = $('#hint').disabled = running;
  $('#exam-legend').hidden = !graded;
  $('#next').hidden = !graded?.passed || stage === LEVELS.length - 1;
  $('#record').textContent = 'Kỷ lục bài này ' + starText(medals[stage]) + ' · ' + medals.filter(Boolean).length + '/' + LEVELS.length + ' bài đã qua';
  drawField();
  drawNetwork();
}

function train(times = 1) {
  graded = suggested = null;
  for (let i = 0; i < times && epochs < maxEpochs; i++) {
    learn(machine, level.train, RATES[rate]);
    epochs++;
  }
}
function stop() {
  running = false;
  if (frame !== null) window.cancelAnimationFrame(frame);
  frame = null;
}
function tick() {
  frame = null;
  if (!running) return;
  train();
  if (epochs >= maxEpochs) {
    stop();
    say('Đã học ' + maxEpochs + ' lượt. Chấm bài, đổi số nơ-ron hoặc làm lại để thử cách khác.');
  } else frame = window.requestAnimationFrame(tick);
  sync();
}
function submit() {
  graded = grade(level, { ...machine, epochs, edits });
  suggested = null;
  const { practice, exam, passed, examOk, frugal, stars } = graded;
  if (!passed) say('Chưa đạt: máy đúng ' + percent(practice) + ' bài tập, cần ' + percent(level.goal) + '.', 'bad');
  else {
    medals[stage] = Math.max(medals[stage], stars);
    const limit = level.neurons ? 'dùng tối đa ' + level.neurons + ' nơ-ron' : level.epochs ? 'học tối đa ' + level.epochs + ' lượt' : 'chỉnh tối đa ' + level.edits + ' nút';
    const notes = [];
    if (!examOk) notes.push(practice - exam > .08 ? 'Bài tập ' + percent(practice) + ' nhưng bài thi chỉ ' + percent(exam) + ': máy đang học vẹt.' : 'Bài thi đạt ' + percent(exam) + ', cần ' + percent(level.exam) + '.');
    if (!frugal) notes.push('Sao còn lại: ' + limit + '.');
    say(starText(stars) + ' ' + (notes.join(' ') || 'Máy làm tốt cả bài thi với ' + level.test.length + ' điểm nó chưa từng thấy.'), stars === 3 ? 'good' : '');
    save();
  }
  sync();
}
function hint() {
  const { params, hidden } = machine;
  if (!level.learn) {
    if (accuracy(params, 0, level.train) >= level.goal) say('Bài tập đã đạt. Chấm bài thử nhé.');
    else {
      const { index, up } = steepest(level, params);
      suggested = index;
      say('Kéo ' + knobNames[index].split(' ')[0] + (up ? ' sang phải' : ' sang trái') + ' sẽ giảm lỗi nhanh nhất lúc này.');
    }
  } else if (level.flips) say('Bắt đầu với ít nơ-ron. Đừng cố đạt 100% bài tập, vì trong đó có bốn nhãn sai.');
  else if (level.hidden[1] && hidden < 2) say('Dưới hai nơ-ron ẩn thì đường ranh chưa gấp khúc được. Bấm + để thêm.');
  else if (!epochs) say('Bấm Học rồi nhìn đường ranh thay đổi. Dừng khi bài tập đạt ' + percent(level.goal) + '.');
  else if (accuracy(params, hidden, level.train) >= level.goal) say('Bài tập đã đạt. Chấm bài để xem máy xử lý điểm mới ra sao.');
  else if (!level.hidden[1]) say('Cho máy học tiếp. Tốc độ Nhanh sửa trọng số nhiều hơn sau mỗi lượt.');
  else say('Nếu học lâu mà không khá lên, máy có thể kẹt. Khởi tạo lại hoặc thêm một nơ-ron.');
  sync();
}
function modal(title, contents) {
  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = contents;
  $('#dialog').showModal();
}
function setHidden(hidden) {
  freshMachine(hidden);
  say(hidden ? 'Máy mới với ' + hidden + ' nơ-ron ẩn, trọng số ngẫu nhiên. Bấm Học.' : 'Máy không có nơ-ron ẩn: chỉ vẽ được một đường thẳng.');
  sync();
}

RATES.forEach((_, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = rateNames[i];
  button.dataset.rate = String(i);
  button.onclick = () => { rate = i; sync(); };
  $('#rates').append(button);
});
$('#fewer').onclick = () => setHidden(machine.hidden - 1);
$('#more').onclick = () => setHidden(machine.hidden + 1);
$('#fresh').onclick = () => { seed++; setHidden(machine.hidden); };
$('#learn').onclick = () => {
  if (running) { stop(); say('Đã dừng ở lượt ' + epochs + '. Chấm bài hoặc học tiếp.'); }
  else if (epochs >= maxEpochs) say('Máy đã học đủ ' + maxEpochs + ' lượt. Làm lại để thử cách khác.');
  else { running = true; say('Máy đang học…'); frame = window.requestAnimationFrame(tick); }
  sync();
};
$('#once').onclick = () => { train(); sync(); };
$('#submit').onclick = submit;
$('#hint').onclick = hint;
$('#reset').onclick = () => loadStage(stage);
$('#next').onclick = () => { loadStage(stage + 1); window.scrollTo({ top: 0 }); };
$('#help').onclick = () => modal('Cách chơi Dạy Máy', '<ol><li>Mỗi điểm thuộc nhóm cam hoặc nhóm xanh. Màu nền là câu trả lời của máy, vạch đậm là đường ranh.</li><li>Bốn bài đầu bạn tự chỉnh trọng số. Từ bài 5, máy tự học bằng gradient descent, bạn chọn tốc độ và số nơ-ron.</li><li><b>Chấm bài</b> đưa ra ' + LEVELS[0].test.length + ' điểm mới máy chưa từng thấy.</li></ol><p>Ba sao: một cho bài tập, một cho bài thi, một cho việc không vượt giới hạn ở ô thứ ba. Trong sơ đồ, dây xanh là trọng số dương, dây cam là âm, dây càng dày thì càng mạnh.</p><p>Mạng nơ-ron chạy thật trên máy bạn, không gửi gì ra ngoài.</p>');
$('#levels').onclick = () => {
  modal('Chọn bài', '<div class="level-list">' + LEVELS.map((item, i) => '<button type="button" data-level="' + i + '"><span>' + item.id + '. ' + item.name + '</span><span aria-label="' + medals[i] + ' trên 3 sao">' + starText(medals[i]) + '</span></button>').join('') + '</div>');
  for (const button of $('#dialog-content').querySelectorAll('[data-level]')) button.onclick = () => {
    loadStage(Number(button.dataset.level));
    $('#dialog').close();
  };
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) { stop(); say('Đã dừng ở lượt ' + epochs + ' khi bạn rời tab.'); sync(); }
});
loadStage(stage);
