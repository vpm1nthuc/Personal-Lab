// Whole-cell simulation keeps the replay, preview and scoring in agreement.
export const WIDTH = 9;
export const HEIGHT = 11;
export const AIMS = [
  { x: -1, y: -1, label: 'Chéo trái', glyph: '↖' },
  { x: 0, y: -1, label: 'Thẳng', glyph: '↑' },
  { x: 1, y: -1, label: 'Chéo phải', glyph: '↗' },
];
const point = ([x, y]) => ({ x, y });
const track = (row, columns) => columns.map(x => point([x, row]));

export const LEVELS = [
  { name: 'Chạm bóng', tip: 'Chọn hướng thẳng. Bóng cần chạm vòng 1 rồi vòng 2 trước khi vào lưới.',
    start: [4, 9], goal: [4], gates: [[4, 7], [4, 4]], par: 0, best: 9 },
  { name: 'Góc bật', tip: 'Bóng bật lại khi gặp hai biên dọc. Hãy nhắm sang phải và quan sát.',
    start: [2, 9], goal: [5], gates: [[5, 6], [7, 2]], par: 0, best: 9 },
  { name: 'Hai đường chuyền', tip: 'Chạm chốt để chọn rẽ trái hoặc phải 90°. Thử chuyển hướng ở giữa sân.',
    start: [1, 9], goal: [4], gates: [[1, 7], [3, 5]], pads: [[1, 5], [4, 5]], par: 2, best: 12 },
  { name: 'Hàng rào cam', tip: 'Ô cam đứng yên. Tính đường bóng đi vòng để tránh va chạm.',
    start: [7, 9], goal: [3, 4], gates: [[7, 7], [5, 6], [4, 3]],
    pads: [[7, 6], [5, 6], [4, 6], [3, 6]], walls: [[7, 5], [5, 4], [3, 4]], par: 2, best: 12 },
  { name: 'Thủ môn bắt nhịp', tip: 'Thủ môn chạy theo vòng lặp. Chọn chờ 0, 1 hoặc 2 nhịp trước khi sút.',
    start: [4, 9], goal: [4], gates: [[4, 7], [4, 4]],
    guards: [{ name: 'Thủ môn', path: track(1, [4, 5, 4, 3]) }], delays: true, par: 0, best: 9 },
  { name: 'Khe hở một nhịp', tip: 'Cầu thủ cam cũng di chuyển. Để bóng và cầu thủ qua điểm giao nhau ở hai nhịp khác nhau.',
    start: [1, 9], goal: [4], gates: [[1, 7], [3, 5], [4, 3]],
    pads: [[1, 5], [3, 5], [4, 5]], walls: [[1, 4]],
    guards: [{ name: 'Hậu vệ', path: track(5, [5, 4, 3, 2, 1, 2, 3, 4]) },
      { name: 'Thủ môn', path: track(1, [3, 4, 5, 4]) }], delays: true, par: 2, best: 14 },
  { name: 'Đường bóng chữ Z', tip: 'Hai vòng đầu dẫn bóng qua nửa trái, rồi bạn phải đổi cánh lần nữa.',
    start: [6, 9], goal: [4], gates: [[6, 8], [2, 7], [2, 5], [4, 3]],
    pads: [[6, 7], [2, 7], [2, 4], [4, 4], [6, 5]], walls: [[3, 6], [1, 4], [3, 2], [2, 8]],
    par: 4, best: 15 },
  { name: 'Chung kết sân đêm', tip: 'Đọc thứ tự vòng, thử chờ nhịp và dùng biên sân như một đường chuyền.',
    start: [2, 9], goal: [3, 4, 5], gates: [[5, 6], [7, 2], [5, 4], [3, 2]],
    pads: [[7, 2], [5, 4], [3, 2], [2, 6]], walls: [[6, 2], [7, 3], [1, 3]],
    guards: [{ name: 'Hậu vệ', path: track(4, [6, 5, 4, 3, 2, 3, 4, 5]) },
      { name: 'Thủ môn', path: track(1, [2, 3, 4, 5, 6, 5, 4, 3]) }], delays: true, par: 3, best: 13 },
  { name: 'Chốt nhử', tip: 'Ba chốt nhưng chỉ cần hai. Tìm chốt bóng không cần rẽ rồi để nó đi thẳng.',
    start: [7, 9], goal: [8], gates: [[8, 6], [5, 3], [7, 1]],
    pads: [[7, 7], [5, 3], [1, 3]], walls: [[7, 4], [2, 5], [4, 1]],
    par: 2, best: 9 },
  { name: 'Ba lần đổi cánh', tip: 'Cả ba chốt đều phải rẽ. Chỉnh từng chốt rồi xem vệt bóng dừng ở đâu.',
    start: [1, 9], goal: [8], gates: [[1, 7], [4, 6], [7, 3]],
    pads: [[3, 5], [4, 6], [7, 1]], walls: [[6, 3], [4, 4], [0, 6], [1, 2]],
    par: 3, best: 11 },
  { name: 'Đợi thủ môn', tip: 'Sút ngay không thể ghi bàn ở sân này. Chờ một hoặc hai nhịp.',
    start: [7, 9], goal: [2], gates: [[7, 7], [5, 5], [0, 2]],
    pads: [[4, 4], [3, 5], [2, 4], [6, 2]], walls: [[6, 4], [5, 7], [2, 5]],
    guards: [{ name: 'Thủ môn', path: track(1, [3, 2, 1, 2]) }], delays: true, par: 2, best: 11 },
  { name: 'Bốn vòng liền mạch', tip: 'Đường ngắn nhất bật biên hai lần. Có một chốt nhử.',
    start: [6, 9], goal: [7], gates: [[8, 7], [5, 8], [3, 6], [5, 4]],
    pads: [[7, 6], [5, 8], [3, 6], [2, 5]], walls: [[3, 1], [3, 2], [5, 2], [3, 4], [5, 7]],
    par: 3, best: 13 },
  { name: 'Hai lớp phòng ngự', tip: 'Thủ môn và hậu vệ đều di chuyển. Chờ ít nhất một nhịp để lọt qua cả hai.',
    start: [1, 9], goal: [2], gates: [[3, 7], [6, 4], [4, 2]],
    pads: [[5, 5], [6, 6], [7, 5], [2, 8]], walls: [[8, 5], [6, 1], [2, 4], [2, 2]],
    guards: [{ name: 'Thủ môn', path: track(1, [5, 4, 3, 2, 3, 4]) },
      { name: 'Hậu vệ', path: track(6, [2, 3, 4, 3, 2, 1]) }], delays: true, par: 3, best: 11 },
  { name: 'Không chốt nào thừa', tip: 'Bốn chốt, bốn lần rẽ. Lần theo thứ tự vòng để biết bóng tới chốt nào trước.',
    start: [4, 9], goal: [7], gates: [[2, 7], [5, 4], [7, 6], [7, 2]],
    pads: [[2, 7], [5, 4], [7, 6], [6, 3]], walls: [[4, 2], [5, 2], [0, 8], [8, 8], [2, 2]],
    par: 4, best: 13 },
  { name: 'Rừng chốt', tip: 'Năm chốt nhưng ba sao chỉ cho rẽ hai lần. Các chốt còn lại để đi thẳng.',
    start: [1, 9], goal: [4], gates: [[2, 6], [4, 8], [7, 5], [5, 1]],
    pads: [[2, 6], [4, 8], [7, 5], [3, 2], [5, 6]], walls: [[7, 7], [5, 5], [8, 2], [3, 8], [7, 4]],
    guards: [{ name: 'Thủ môn', path: track(1, [5, 6, 7, 6, 5, 4]) }], delays: true, par: 2, best: 13 },
  { name: 'Vòng xa mới tới', tip: 'Bốn lần rẽ, một chốt nhử và thủ môn đang chạy. Sút ngay sẽ không ghi bàn.',
    start: [1, 9], goal: [4], gates: [[1, 5], [6, 6], [8, 4], [5, 1]],
    pads: [[3, 7], [1, 5], [2, 4], [5, 7], [4, 7]], walls: [[6, 4], [0, 5], [0, 2], [8, 7], [2, 7]],
    guards: [{ name: 'Thủ môn', path: track(1, [3, 4, 5, 4]) }], delays: true, par: 4, best: 15 },
  { name: 'Năm vòng sáng', tip: 'Năm vòng, hai người cản. Mỗi lần rẽ chỉ nối được một đoạn ngắn.',
    start: [2, 9], goal: [7], gates: [[4, 7], [2, 5], [0, 3], [5, 4], [7, 2]],
    pads: [[4, 7], [2, 1], [6, 5], [6, 1], [5, 8]], walls: [[4, 4], [1, 6], [6, 2], [8, 7], [7, 3], [2, 3]],
    guards: [{ name: 'Thủ môn', path: track(1, [5, 4, 3, 4]) },
      { name: 'Hậu vệ', path: track(6, [6, 5, 4, 3, 4, 5]) }], delays: true, par: 4, best: 17 },
  { name: 'Siêu cúp sân đêm', tip: 'Năm lần rẽ, năm vòng và hai người cản. Ghi từng đoạn đường trước khi canh nhịp.',
    start: [3, 9], goal: [6], gates: [[6, 6], [4, 4], [1, 7], [2, 4], [4, 2]],
    pads: [[7, 5], [6, 4], [5, 5], [4, 4], [1, 7], [7, 8]], walls: [[8, 2], [0, 2], [8, 6], [5, 4], [5, 2]],
    guards: [{ name: 'Thủ môn', path: track(1, [4, 3, 2, 1, 2, 3]) },
      { name: 'Hậu vệ', path: track(3, [5, 4, 3, 4]) }], delays: true, par: 5, best: 17 },
].map((level, index) => ({
  ...level, id: index + 1, start: point(level.start), gates: level.gates.map(point),
  pads: (level.pads || []).map(point), walls: (level.walls || []).map(point),
  guards: level.guards || [],
}));

const same = (a, b) => a.x === b.x && a.y === b.y;
export function guardsAt(level, tick) {
  return level.guards.map(guard => ({ ...guard.path[tick % guard.path.length], name: guard.name }));
}

export function simulate(level, aim, rotations = [], delay = 0) {
  let { x, y } = level.start;
  let { x: dx, y: dy } = AIMS[aim];
  const frames = [{ x, y, tick: 0, ring: 0 }];
  let ring = 0;
  let bounces = 0;
  const used = new Set();
  for (let tick = 1; tick <= delay; tick++) frames.push({ x, y, tick, ring });
  const finish = (outcome, detail = '') => ({
    outcome, detail, frames, ring, used: used.size, steps: frames.length - 1 - delay, bounces,
  });
  for (let tick = delay + 1; tick <= delay + 32; tick++) {
    const before = { x, y };
    if (x + dx < 0 || x + dx >= WIDTH) {
      dx *= -1;
      bounces++;
    }
    if (y + dy >= HEIGHT) {
      dy *= -1;
      bounces++;
    }
    x += dx;
    y += dy;
    const to = { x, y };
    const frame = { ...to, ring, tick };
    frames.push(frame);
    if (level.walls.some(wall => same(wall, to))) return finish('wall');
    const oldGuards = guardsAt(level, tick - 1);
    const blocker = guardsAt(level, tick).find((guard, index) =>
      same(guard, to) || (same(guard, before) && same(oldGuards[index], to)));
    if (blocker) return finish('guard', blocker.name);
    if (y === 0) {
      if (!level.goal.includes(x)) return finish('wide');
      return finish(ring === level.gates.length ? 'goal' : 'locked');
    }
    if (ring < level.gates.length && same(level.gates[ring], to)) {
      ring++;
      frame.ring = ring;
    }
    const pad = level.pads.findIndex(anchor => same(anchor, to));
    const turn = rotations[pad];
    if (turn === 1 || turn === -1) {
      [dx, dy] = [-dy * turn, dx * turn];
      used.add(pad);
      frame.pad = pad;
    }
  }
  return finish('stuck');
}

export function starsFor(level, play, rotations) {
  if (play.outcome !== 'goal') return 0;
  const efficient = rotations.filter(Boolean).length <= level.par;
  return 1 + Number(efficient) + Number(efficient && play.steps <= level.best);
}

export function bestPlan(level, current = { aim: 1, rotations: [], delay: 0 }) {
  let best = null;
  const count = 3 ** level.pads.length;
  const enc = [0, -1, 1];
  for (let code = 0; code < count; code++) {
    const rotations = level.pads.map((_, i) => enc[Math.floor(code / 3 ** i) % 3]);
    for (let aim = 0; aim < AIMS.length; aim++) {
      for (let delay = 0; delay <= (level.delays ? 2 : 0); delay++) {
        const play = simulate(level, aim, rotations, delay);
        if (play.outcome !== 'goal') continue;
        const stars = starsFor(level, play, rotations);
        const changes = Number(aim !== current.aim) + Number(delay !== current.delay) +
          rotations.filter((turn, i) => turn !== (current.rotations[i] || 0)).length;
        const score = stars * 1000 - changes * 40 - play.steps;
        if (!best || score > best.score) best = { aim, rotations, delay, play, score, stars };
      }
    }
  }
  return best;
}
