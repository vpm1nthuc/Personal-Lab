// A real one-hidden-layer network. Everything here is pure so tests can train it too.
export const SPAN = 4;
export const WEIGHT_LIMIT = 6;
export const BIAS_LIMIT = 8;
export const RATES = [0.03, 0.1, 0.4];

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = next => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
const inside = n => Math.max(-SPAN + 0.15, Math.min(SPAN - 0.15, n));
const cloud = (cx, cy, spread) => (next, label, centre) => {
  const [x, y] = centre || [cx, cy];
  return { x: inside(x + gauss(next) * spread), y: inside(y + gauss(next) * spread), label };
};
const pair = (a, b, spread) => (next, label) => cloud(0, 0, spread)(next, label, label ? b : a);

const shapes = {
  sides: pair([-1.9, 0], [1.9, 0], 0.62),
  tilt: pair([-1.4, -1.4], [1.4, 1.4], 0.72),
  shift: pair([0.2, -0.9], [2.4, 1.7], 0.62),
  overlap: pair([-1.1, 0.9], [1.1, -0.9], 1.0),
  long: pair([-0.9, 1.9], [0.9, -0.3], 0.72),
  xor(next, label) {
    const side = next() < 0.5 ? -1 : 1;
    return cloud(0, 0, 0.6)(next, label, [side * 1.7, (label ? side : -side) * 1.7]);
  },
  ring(next, label) {
    const angle = next() * 2 * Math.PI, radius = label ? next() * 1.15 : 2.3 + next() * 1.0;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, label };
  },
  moons(next, label) {
    const angle = next() * Math.PI, wobble = () => gauss(next) * 0.2;
    return label
      ? { x: inside(1.0 - Math.cos(angle) * 2 + wobble()), y: inside(0.75 - Math.sin(angle) * 2 + wobble()), label }
      : { x: inside(-1.0 + Math.cos(angle) * 2 + wobble()), y: inside(-0.75 + Math.sin(angle) * 2 + wobble()), label };
  },
  stripes(next, label) {
    const band = label ? 0 : next() < 0.5 ? -2.5 : 2.5;
    return { x: inside(band + gauss(next) * 0.45), y: (next() * 2 - 1) * 3.4, label };
  },
};

function sample(level, count, seed, flips = 0) {
  const next = random(seed);
  const points = Array.from({ length: count }, (_, i) => shapes[level.shape](next, i % 2));
  for (let i = 0; i < flips; i++) points[i * 5 + 1].label = 1 - points[i * 5 + 1].label;
  return points;
}

// goal and exam are the shares of practice and exam points to get right. The third star has its own limit.
export const LEVELS = [
  { name: 'Một nút vặn', shape: 'sides', free: [0], edits: 1,
    tip: 'Trọng số w₁ cho máy biết nên để ý chiều ngang bao nhiêu. Kéo nó để nền xanh nằm dưới các ô vuông xanh.' },
  { name: 'Xoay đường ranh', shape: 'tilt', free: [0, 1], edits: 2,
    tip: 'w₂ là chiều dọc. Hai trọng số cùng nhau quyết định độ nghiêng của đường ranh.' },
  { name: 'Dời đường ranh', shape: 'shift', free: [0, 1, 2], edits: 4,
    tip: 'Hai nhóm không còn đối xứng qua tâm. Độ lệch b đẩy đường ranh đi mà không xoay nó.' },
  { name: 'Không thể đúng hết', shape: 'overlap', free: [0, 1, 2], edits: 5, goal: 0.9, exam: 0.9,
    tip: 'Hai nhóm lẫn vào nhau. Dữ liệu thật thường như vậy: đúng 90% đã là tốt.' },
  { name: 'Để máy tự học', shape: 'long', learn: true, start: [4, -6, -6], epochs: 60,
    tip: 'Máy đang sai. Mỗi lượt học, nó tính lỗi rồi tự sửa trọng số một chút. So ba tốc độ học xem khác nhau ra sao.' },
  { name: 'Một đường không đủ', shape: 'xor', learn: true, hidden: [0, 4], neurons: 3, seed: 2,
    tip: 'Không đường thẳng nào tách được bốn góc này. Thêm nơ-ron ẩn: mỗi nơ-ron vẽ một đường, đầu ra ghép chúng lại.' },
  { name: 'Dải giữa', shape: 'stripes', learn: true, hidden: [0, 4], neurons: 2,
    tip: 'Nhóm xanh nằm kẹp giữa. Thử nghĩ xem cần ít nhất mấy đường ranh.' },
  { name: 'Vòng vây', shape: 'ring', learn: true, hidden: [0, 6], neurons: 4, exam: 0.93,
    tip: 'Phải khoanh kín nhóm xanh. Nếu máy đúng bài tập mà trượt bài thi, thử học thêm hoặc khởi tạo lại.' },
  { name: 'Đừng học vẹt', shape: 'tilt', learn: true, hidden: [0, 8], neurons: 2, goal: 0.8, exam: 0.95, flips: 4, count: 28,
    tip: 'Bài tập có bốn điểm bị gán nhầm nhãn. Máy quá lớn, học quá lâu sẽ thuộc luôn cả lỗi và làm bài thi kém đi.' },
  { name: 'Hai vầng trăng', shape: 'moons', learn: true, hidden: [0, 8], goal: 0.97, exam: 0.97, neurons: 3,
    tip: 'Bài tổng kết: tự chọn số nơ-ron, tốc độ học và lúc dừng.' },
].map((level, index) => ({
  hidden: [0, 0], goal: 0.95, exam: 0.95, ...level, id: index + 1,
  train: sample(level, level.count || 60, 100 + index, level.flips),
  test: sample(level, 200, 900 + index),
}));

export const paramCount = hidden => hidden ? hidden * 4 + 1 : 3;
/** Parameter i is a bias when it closes a neuron. Order: [wx, wy, b] per hidden neuron, then the output neuron. */
export const isBias = (hidden, i) => i === paramCount(hidden) - 1 || (i < hidden * 3 && i % 3 === 2);
export const limitFor = (hidden, i) => isBias(hidden, i) ? BIAS_LIMIT : WEIGHT_LIMIT;

export function initial(hidden, seed = 1) {
  if (!hidden) return [0, 0, 0];
  const next = random(seed * 7919 + hidden);
  return Array.from({ length: paramCount(hidden) }, () => gauss(next) * 0.7);
}

export function hiddenValues(params, hidden, x, y) {
  const values = [];
  for (let i = 0; i < hidden; i++) values.push(Math.tanh(params[i * 3] * x + params[i * 3 + 1] * y + params[i * 3 + 2]));
  return values;
}
export function predict(params, hidden, x, y) {
  const inputs = hidden ? hiddenValues(params, hidden, x, y) : [x, y], from = hidden * 3;
  let z = params[from + inputs.length];
  for (let i = 0; i < inputs.length; i++) z += params[from + i] * inputs[i];
  return 1 / (1 + Math.exp(-z));
}
export function accuracy(params, hidden, points) {
  return points.filter(p => Number(predict(params, hidden, p.x, p.y) > 0.5) === p.label).length / points.length;
}

/** Mean cross-entropy and its exact gradient by backpropagation. */
export function lossAndGradient(params, hidden, points) {
  const grad = params.map(() => 0), from = hidden * 3;
  let loss = 0;
  for (const { x, y, label } of points) {
    const inputs = hidden ? hiddenValues(params, hidden, x, y) : [x, y];
    const p = predict(params, hidden, x, y), error = p - label;
    loss -= Math.log(Math.max(1e-9, label ? p : 1 - p));
    for (let i = 0; i < inputs.length; i++) {
      grad[from + i] += error * inputs[i];
      if (!hidden) continue;
      const back = error * params[from + i] * (1 - inputs[i] ** 2);
      grad[i * 3] += back * x;
      grad[i * 3 + 1] += back * y;
      grad[i * 3 + 2] += back;
    }
    grad[from + inputs.length] += error;
  }
  return { loss: loss / points.length, grad: grad.map(g => g / points.length) };
}

/** One pass over all training points: gradient descent with momentum, kept inside the slider range. */
export function learn(state, points, rate) {
  const { loss, grad } = lossAndGradient(state.params, state.hidden, points);
  state.speed ??= grad.map(() => 0);
  state.speed = state.speed.map((v, i) => 0.9 * v - rate * grad[i]);
  state.params = state.params.map((value, i) => {
    const limit = limitFor(state.hidden, i);
    return Math.max(-limit, Math.min(limit, value + state.speed[i]));
  });
  return loss;
}

/** Grades a finished attempt. Passing practice earns the first star; the exam and the limit earn one each. */
export function grade(level, { params, hidden, edits = 0, epochs = 0 }) {
  const practice = accuracy(params, hidden, level.train), exam = accuracy(params, hidden, level.test);
  const passed = practice >= level.goal, examOk = passed && exam >= level.exam;
  const frugal = passed && (level.neurons ? hidden <= level.neurons : level.epochs ? epochs <= level.epochs : edits <= level.edits);
  return { practice, exam, passed, examOk, frugal, stars: Number(passed) + Number(examOk) + Number(frugal) };
}

/** Which free weight would lower the error fastest, and in which direction. */
export function steepest(level, params) {
  const { grad } = lossAndGradient(params, 0, level.train);
  const index = level.free.reduce((best, i) => Math.abs(grad[i]) > Math.abs(grad[best]) ? i : best, level.free[0]);
  return { index, up: grad[index] < 0 };
}
