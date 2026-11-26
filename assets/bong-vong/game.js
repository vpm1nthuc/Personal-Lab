import { WIDTH, HEIGHT, AIMS, LEVELS, guardsAt, simulate, starsFor, bestPlan } from './engine.js';

const $ = selector => document.querySelector(selector);
const cacheKey = 'bong-vong-v1';
const canvas = $('#field');
const ctx = canvas.getContext('2d');
const cell = 60;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const turnLabels = { '0': 'Đi thẳng', '-1': 'Rẽ trái', '1': 'Rẽ phải' };
const turnMarks = { '0': '·', '-1': '↶', '1': '↷' };
let saved;
try { saved = JSON.parse(localStorage.getItem(cacheKey)); } catch {}
const medals = LEVELS.map((_, i) => {
  const n = saved?.medals?.[i];
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0;
});
let sound = saved?.sound === true;
let stage = Number.isInteger(saved?.stage) ? Math.max(0, Math.min(LEVELS.length - 1, saved.stage)) : 0;
let level, plan, result, resultPlan, startedAt, beforeFrame, frameIndex;
let shooting = false, attempts = 0, suggestion = null, audio;

function save() {
  try { localStorage.setItem(cacheKey, JSON.stringify({ stage, medals, sound })); } catch {}
}
function say(text, tone = '') {
  const feedback = $('#feedback');
  feedback.textContent = text;
  feedback.dataset.tone = tone;
}
function soundLabel() {
  const button = $('#sound');
  button.textContent = sound ? '♫ Bật' : '♫ Tắt';
  button.setAttribute('aria-label', sound ? 'Tắt âm thanh' : 'Bật âm thanh');
  button.setAttribute('aria-pressed', String(sound));
}
function unlockAudio() {
  if (!sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      audio ??= new Audio();
      audio.resume().catch(() => {});
    }
  } catch {}
}
function tone(notes) {
  if (!sound || audio?.state !== 'running') return;
  notes.forEach((frequency, i) => {
    const source = audio.createOscillator(), gain = audio.createGain();
    const time = audio.currentTime + i * .075;
    source.type = 'sine';
    source.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, time);
    gain.gain.exponentialRampToValueAtTime(.12, time + .018);
    gain.gain.exponentialRampToValueAtTime(.001, time + .15);
    source.connect(gain).connect(audio.destination);
    source.start(time);
    source.stop(time + .17);
  });
}
function segment(parent, items, onSelect) {
  const area = $(parent + ' .segments');
  area.replaceChildren(...items.map((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => onSelect(index);
    return button;
  }));
}
function loadStage(index) {
  stage = index;
  level = LEVELS[stage];
  plan = { aim: 1, rotations: level.pads.map(() => 0), delay: 0 };
  result = null;
  resultPlan = null;
  suggestion = null;
  attempts = 0;
  frameIndex = 0;
  $('#level-number').textContent = 'Màn ' + level.id + ' / ' + LEVELS.length;
  $('#level-name').textContent = level.name;
  $('#brief').textContent = level.tip;
  $('#delays').hidden = !level.delays;
  $('#anchors').replaceChildren(...level.pads.map((point, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'anchor';
    button.style.left = (point.x + .5) / WIDTH * 100 + '%';
    button.style.top = (point.y + .5) / HEIGHT * 100 + '%';
    button.onclick = () => {
      const turn = plan.rotations[i];
      plan.rotations[i] = turn === 0 ? -1 : turn === -1 ? 1 : 0;
      change('Chốt ' + (i + 1) + ' · ' + turnLabels[plan.rotations[i]]);
    };
    return button;
  }));
  say('Qua các vòng theo thứ tự để mở lưới.');
  syncControls();
  draw();
  save();
}
function change(message) {
  suggestion = null;
  result = null;
  say(message);
  syncControls();
  draw();
}
function syncControls() {
  const setButtons = (selector, active, kind) => {
    [...$(selector + ' .segments').children].forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === active));
      button.disabled = shooting;
      button.classList.toggle('suggested', suggestion?.kind === kind && suggestion.index === i);
    });
  };
  setButtons('#aims', plan.aim, 'aim');
  setButtons('#delays', plan.delay, 'delay');
  [...$('#anchors').children].forEach((button, i) => {
    const turns = shooting ? resultPlan.rotations : plan.rotations;
    const turn = turns[i];
    const gate = level.gates.findIndex(p => p.x === level.pads[i].x && p.y === level.pads[i].y);
    button.dataset.turn = turn;
    button.innerHTML = turnMarks[turn] + (gate < 0 ? '' : '<small>' + (gate + 1) + '</small>');
    button.setAttribute('aria-label', 'Chốt ' + (i + 1) + ', ' + turnLabels[turn] + (gate < 0 ? '' : ', vòng ' + (gate + 1)));
    button.classList.toggle('suggested', suggestion?.kind === 'pad' && suggestion.index === i);
    button.disabled = shooting;
  });
  $('#shoot').disabled = shooting;
  $('#shoot').textContent = shooting ? 'Bóng đang lăn…' : attempts ? 'Sút lại' : 'Sút bóng';
  $('#hint').disabled = shooting;
  $('#replay').disabled = shooting || !resultPlan;
  $('#levels').disabled = shooting;
  $('#next').hidden = stage === LEVELS.length - 1 || !medals[stage];
  $('#next').disabled = shooting;
  const stars = '★'.repeat(medals[stage]) + '☆'.repeat(3 - medals[stage]);
  $('#record').textContent = stars + ' · ' + attempts + ' cú sút · ' + medals.filter(Boolean).length + '/' + LEVELS.length + ' màn đã qua';
}

const center = n => (n + .5) * cell;
function ring(x, y, radius, stroke, thickness = 2, fill = '') {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = thickness;
  ctx.stroke();
}
function line(x, y, endX, endY, color, thickness) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();
}
function drawPitch(active, final) {
  ctx.fillStyle = '#151a30';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let x = 0; x < WIDTH; x++) {
    for (let y = 0; y < HEIGHT; y++) {
      if ((x + y) % 2) {
        ctx.fillStyle = '#1b223b';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
      ctx.fillStyle = '#3d456586';
      ctx.fillRect(center(x) - 1, center(y) - 1, 2, 2);
    }
  }
  line(cell / 2, center(5), canvas.width - cell / 2, center(5), '#444c71', 2);
  ring(center(4), center(5), 76, '#444c71', 2);
  ctx.strokeStyle = '#66618d';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  const goalStart = level.goal[0] * cell + 5, goalWidth = level.goal.length * cell - 10;
  const open = active === level.gates.length;
  ctx.fillStyle = open ? '#35472b' : '#252947';
  ctx.fillRect(goalStart, 5, goalWidth, 49);
  ctx.strokeStyle = open ? '#dbfa8a' : '#8e82ad';
  ctx.lineWidth = final ? 4 : 2;
  ctx.strokeRect(goalStart, 5, goalWidth, 49);
  ctx.save();
  ctx.beginPath();
  ctx.rect(goalStart, 5, goalWidth, 49);
  ctx.clip();
  for (let x = goalStart - 44; x < goalStart + goalWidth; x += 10) {
    line(x, 5, x + 46, 54, open ? '#b7d86c58' : '#7b78914d', 1);
  }
  ctx.restore();
  if (!open) line(goalStart + 3, 50, goalStart + goalWidth - 3, 50, '#ffae7f', 3);

  for (const wall of level.walls) {
    const x = center(wall.x), y = center(wall.y);
    ctx.fillStyle = '#874b44';
    ctx.fillRect(x - 18, y - 17, 36, 34);
    ctx.strokeStyle = '#ffae7f';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 18, y - 17, 36, 34);
    line(x - 12, y + 9, x + 11, y - 9, '#ffae7f', 3);
  }
  for (const guard of level.guards) {
    const xs = guard.path.map(p => p.x);
    ctx.setLineDash([4, 7]);
    line(center(Math.min(...xs)), center(guard.path[0].y), center(Math.max(...xs)), center(guard.path[0].y), '#ffae7f64', 3);
    ctx.setLineDash([]);
  }
  level.gates.forEach((gate, i) => {
    const x = center(gate.x), y = center(gate.y);
    const color = i < active ? '#dbfa8a' : i === active ? '#e7f9bc' : '#84a899';
    ring(x, y, 23, color, i === active ? 4 : 2, i < active ? '#567546' : '#20373c');
    ctx.fillStyle = color;
    ctx.font = 'bold 23px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(i < active ? '✓' : String(i + 1), x, y + 1);
  });
}
function ball(x, y, color) {
  const bx = center(x), by = center(y);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ring(bx, by, 13, color, 2, '#f6f5ff');
  ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * Math.PI * 2 - Math.PI / 2;
    const px = bx + Math.cos(angle) * 6, py = by + Math.sin(angle) * 6;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#3a3458';
  ctx.fill();
}
function draw(index = 0, progress = 1) {
  const frame = result?.frames[index];
  const prev = result?.frames[Math.max(0, index - 1)] || frame;
  const settled = progress >= 1 ? frame : prev;
  const rings = settled?.ring || 0;
  drawPitch(rings, Boolean(result?.outcome === 'goal' && index === result.frames.length - 1));
  if (result) {
    for (let i = 1; i <= index; i++) {
      const a = result.frames[i - 1], b = result.frames[i];
      const p = i === index ? progress : 1;
      line(center(a.x), center(a.y), center(a.x + (b.x - a.x) * p), center(a.y + (b.y - a.y) * p),
        a.ring ? '#c3ee8fa5' : '#ac98ffa5', 4);
    }
  } else {
    const { x, y } = level.start;
    const direction = AIMS[plan.aim];
    ctx.setLineDash([7, 7]);
    line(center(x), center(y), center(x + direction.x * 1.45), center(y - 1.45), '#d7caff', 4);
    ctx.setLineDash([]);
  }
  const tick = settled?.tick ?? plan.delay;
  const guards = guardsAt(level, tick);
  const targets = frame && progress < 1 ? guardsAt(level, frame.tick) : guards;
  guards.forEach((guard, i) => {
    const gx = center(guard.x + (targets[i].x - guard.x) * progress);
    const gy = center(guard.y);
    ring(gx, gy, 17, '#ffae7f', 2, '#a75046');
    ctx.fillStyle = '#ffe3ca';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(guard.name === 'Thủ môn' ? 'TM' : 'HV', gx, gy);
  });
  if (frame) ball(prev.x + (frame.x - prev.x) * progress, prev.y + (frame.y - prev.y) * progress, rings ? '#dbfa8a' : '#bcabff');
  else ball(level.start.x, level.start.y, '#bcabff');
  $('#ring-count').textContent = 'Vòng ' + rings + '/' + level.gates.length;
  $('#tick').textContent = 'Nhịp ' + tick;
}
function play(replay = false) {
  if (shooting || (replay && !resultPlan)) return;
  if (!replay) {
    resultPlan = { ...plan, rotations: [...plan.rotations] };
    attempts++;
  }
  result = simulate(level, resultPlan.aim, resultPlan.rotations, resultPlan.delay);
  suggestion = null;
  unlockAudio();
  shooting = true;
  startedAt = null;
  frameIndex = 0;
  beforeFrame = result.frames[0];
  say(replay ? 'Đang xem lại cú sút.' : 'Theo dõi vòng sáng và đường chạy đối thủ.');
  syncControls();
  window.requestAnimationFrame(animate);
}
function animate(time) {
  startedAt ??= time;
  const step = reduceMotion.matches ? 65 : 155;
  const position = (time - startedAt) / step;
  frameIndex = Math.min(result.frames.length - 1, Math.ceil(position));
  const end = position >= result.frames.length - 1;
  const progress = end || !frameIndex ? 1 : position - frameIndex + 1;
  draw(frameIndex, progress);
  const active = result.frames[end || progress >= 1 ? frameIndex : Math.max(0, frameIndex - 1)];
  if (active !== beforeFrame) {
    if (active.ring > beforeFrame.ring) tone([390 + active.ring * 105]);
    for (const [i, button] of [...$('#anchors').children].entries()) {
      button.classList.toggle('firing', active.pad === i);
    }
    beforeFrame = active;
  }
  if (!end) { window.requestAnimationFrame(animate); return; }
  shooting = false;
  for (const button of $('#anchors').children) button.classList.remove('firing');
  if (result.outcome === 'goal') {
    const stars = starsFor(level, result, resultPlan.rotations);
    medals[stage] = Math.max(medals[stage], stars);
    const detail = stars < 3
      ? ' Ba sao cần tối đa ' + level.par + ' chốt rẽ và ' + level.best + ' bước bóng.'
      : stage === LEVELS.length - 1 ? ' Bạn đã ghi bàn ở sân chung kết!' : '';
    say('Vào lưới! ' + '★'.repeat(stars) + ' · ' + result.steps + ' bước bóng.' + detail, 'goal');
    tone([523, 659, 784, 1047]);
    if (!reduceMotion.matches) $('.pitch').animate([{ boxShadow: '0 0 45px #dbfa8aaa' }, { boxShadow: '0 0 22px #ad91ef22' }], { duration: 780 });
    save();
  } else {
    const explanation = {
      guard: result.detail + ' đã cản cú sút.' + (level.delays ? ' Thử chờ thêm một nhịp.' : ''),
      wall: 'Bóng chạm cầu thủ đứng chắn. Hãy đổi hướng trước điểm va chạm.',
      locked: 'Lưới còn khóa. Bóng mới qua ' + result.ring + '/' + level.gates.length + ' vòng.',
      wide: 'Bóng đi ra ngoài khung thành. Hãy quan sát vệt sút và đổi hướng.',
      stuck: 'Bóng đi quá 32 bước. Đổi chốt để tránh lặp đường bóng.',
    };
    say(explanation[result.outcome], 'miss');
    tone([190, 130]);
  }
  syncControls();
  // On replay the settings you are editing may differ from the shot shown.
  if (resultPlan.aim !== plan.aim || resultPlan.delay !== plan.delay ||
      resultPlan.rotations.some((turn, i) => turn !== plan.rotations[i])) {
    result = null;
    draw();
  }
}
function hint() {
  const solution = bestPlan(level, plan);
  if (!solution) { say('Màn này chưa có gợi ý.'); return; }
  const pad = solution.rotations.findIndex((turn, i) => turn !== plan.rotations[i]);
  if (solution.aim !== plan.aim) {
    suggestion = { kind: 'aim', index: solution.aim };
    say('Gợi ý hướng sút · ' + AIMS[solution.aim].label + '.');
  } else if (pad >= 0) {
    suggestion = { kind: 'pad', index: pad };
    say('Gợi ý chốt ' + (pad + 1) + ' · ' + turnLabels[solution.rotations[pad]] + '.');
  } else if (solution.delay !== plan.delay) {
    suggestion = { kind: 'delay', index: solution.delay };
    say('Gợi ý chờ ' + solution.delay + ' nhịp.');
  } else say('Đường bóng đã sẵn sàng. Sút thử nhé!');
  syncControls();
}
function modal(title, contents) {
  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = contents;
  $('#dialog').showModal();
}

segment('#aims', AIMS.map(aim => aim.glyph + ' ' + aim.label), aim => {
  plan.aim = aim;
  change('Hướng sút · ' + AIMS[aim].label);
});
segment('#delays', ['Sút ngay', '1 nhịp', '2 nhịp'], delay => {
  plan.delay = delay;
  change(delay ? 'Vị trí đối thủ sau ' + delay + ' nhịp đang hiện trên sân.' : 'Sút ngay ở nhịp 0.');
});
$('#shoot').onclick = () => play();
$('#replay').onclick = () => play(true);
$('#hint').onclick = hint;
$('#next').onclick = () => loadStage(stage + 1);
$('#sound').onclick = () => {
  sound = !sound;
  unlockAudio();
  soundLabel();
  save();
};
$('#help').onclick = () => modal('Cách chơi Bóng Vòng', '<ol><li>Chọn hướng sút. Bóng bật lại khi gặp hai biên dọc hoặc biên sau lưng.</li><li>Chạm chốt để đổi giữa đi thẳng, rẽ trái và rẽ phải 90° so với hướng bóng đi tới.</li><li>Qua vòng theo thứ tự 1, 2, 3… rồi đưa bóng vào lưới. Vạch cam chấm là đường chạy đối thủ. Một số màn cho chờ 1 hoặc 2 nhịp.</li></ol><p>Ghi bàn được một sao. Ít chốt rẽ và đường bóng ngắn giúp lấy đủ ba sao. Có thể thử lại thoải mái.</p>');
$('#levels').onclick = () => {
  modal('Chọn sân', '<div class="level-list">' + LEVELS.map((item, i) =>
    '<button type="button" data-level="' + i + '"><span>' + item.id + '. ' + item.name + '</span><span>' +
      '★'.repeat(medals[i]) + '☆'.repeat(3 - medals[i]) + '</span></button>').join('') + '</div>');
  for (const button of $('#dialog-content').querySelectorAll('[data-level]')) {
    button.onclick = () => {
      loadStage(Number(button.dataset.level));
      $('#dialog').close();
    };
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && shooting) startedAt = null;
});
soundLabel();
loadStage(stage);
