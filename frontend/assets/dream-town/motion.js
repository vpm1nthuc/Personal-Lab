// Presentation timelines use the committed game result as input.
// Finishing or skipping an animation never changes game state.
const running = new Set();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.2,.75,.25,1)';
export const diceFaces = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function motionAllowed(speed) {
  return speed !== 'reduced' && !reducedMotion.matches && !document.hidden;
}

export function finishMotion() {
  for (const animation of running) {
    try { animation.finish(); } catch { animation.cancel(); }
  }
}
reducedMotion.addEventListener?.('change', event => {
  if (event.matches) finishMotion();
});

export function animate(node, frames, options) {
  if (!node?.animate) return Promise.resolve();
  const animation = node.animate(frames, options);
  running.add(animation);
  return animation.finished.catch(() => {}).finally(() => running.delete(animation));
}

export async function tumbleDice(row, result, speed, duration = 1100) {
  if (!row) return;
  const dice = [...row.children];
  if (!motionAllowed(speed)) {
    dice.forEach((die, i) => { die.textContent = diceFaces[result[i]]; });
    return;
  }
  row.setAttribute('aria-busy', 'true');
  await Promise.all(dice.map(async (die, i) => {
    const direction = i === 0 ? -1 : 1;
    let face = result[i];
    const ticker = setInterval(() => {
      face = face % 6 + 1;
      die.textContent = diceFaces[face];
    }, 58);
    try {
      await animate(die, [
        { transform: 'translateY(0) rotate(0deg) scale(1)' },
        { transform: 'translateY(-15px) rotate(' + direction * 145 + 'deg) scale(1.13)', offset: .46 },
        { transform: 'translateY(2px) rotate(' + direction * 360 + 'deg) scale(1.04,.92)', offset: .86 },
        { transform: 'translateY(0) rotate(' + direction * 360 + 'deg) scale(1)' },
      ], { duration, delay: i * 45, easing: ease });
    } finally {
      clearInterval(ticker);
      die.textContent = diceFaces[result[i]];
    }
  }));
  row.removeAttribute('aria-busy');
}

export function tileRoute(start, steps, size = 24) {
  return Array.from({ length: steps + 1 }, (_, i) => (start + i) % size);
}

export async function hopToken(board, playerId, route, portrait, speed, travel, stepTime = 190) {
  if (!board || route.length < 2 || !motionAllowed(speed)) return;
  const origin = board.getBoundingClientRect();
  if (!origin.width || !origin.height) return;
  const points = route.map(index => {
    const tile = board.querySelector('[data-tile="' + index + '"]');
    const box = tile.getBoundingClientRect();
    return { x: box.left + box.width / 2 - origin.left, y: box.bottom - box.height * .24 - origin.top };
  });
  const original = board.querySelector('[data-token="' + playerId + '"]');
  const rider = document.createElement('span');
  rider.className = 'travel-token';
  rider.setAttribute('aria-hidden', 'true');
  rider.innerHTML = portrait;
  const [start] = points;
  rider.style.left = start.x + 'px';
  rider.style.top = start.y + 'px';
  const translate = (x, y, scale = 1) =>
    'translate3d(' + (x - start.x) + 'px,' + (y - start.y) + 'px,0) scale(' + scale + ')';
  const frames = [{ transform: translate(start.x, start.y), offset: 0 }];
  const steps = points.length - 1;
  for (let i = 1; i <= steps; i++) {
    const a = points[i - 1], b = points[i];
    frames.push(
      { transform: translate((a.x + b.x) / 2, (a.y + b.y) / 2 - (travel ? 11 : 7), 1.09), offset: (i - .5) / steps },
      { transform: translate(b.x, b.y), offset: i / steps },
    );
  }
  original?.classList.add('in-transit');
  board.append(rider);
  try {
    const duration = 180 + steps * stepTime;
    await animate(rider, frames, { duration, easing: 'linear' });
  } finally {
    rider.remove();
    original?.classList.remove('in-transit');
  }
}

export function tileBurst(tile, color, speed) {
  if (!tile || !motionAllowed(speed)) return;
  const board = tile.closest('.board');
  const origin = board.getBoundingClientRect(), box = tile.getBoundingClientRect();
  const burst = document.createElement('span');
  burst.className = 'tile-burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.style.left = box.left + box.width / 2 - origin.left + 'px';
  burst.style.top = box.top + box.height / 2 - origin.top + 'px';
  burst.style.color = color;
  const count = speed === 'fast' ? 4 : 8;
  const particles = Array.from({ length: count }, (_, i) => {
    const dot = document.createElement('i');
    const angle = i / count * Math.PI * 2;
    const radius = 20 + (i % 3) * 5;
    burst.append(dot);
    return animate(dot, [
      { transform: 'translate(0,0) scale(.25)', opacity: 0 },
      { opacity: 1, offset: .18 },
      { transform: 'translate(' + Math.cos(angle) * radius + 'px,' + Math.sin(angle) * radius + 'px) scale(0)', opacity: 0 },
    ], { duration: 530, easing: ease });
  });
  board.append(burst);
  Promise.all(particles).then(() => burst.remove());
}

export function celebrate(dialog, colors, speed) {
  if (!motionAllowed(speed)) return;
  const layer = document.createElement('div');
  layer.className = 'celebration';
  layer.setAttribute('aria-hidden', 'true');
  dialog.prepend(layer);
  const count = speed === 'fast' ? 14 : 26;
  const animations = Array.from({ length: count }, (_, i) => {
    const piece = document.createElement('i');
    piece.style.left = ((i * 37) % 100) + '%';
    piece.style.backgroundColor = colors[i % colors.length];
    layer.append(piece);
    const drift = (i % 7 - 3) * 18;
    return animate(piece, [
      { transform: 'translate3d(0,-16px,0) rotate(0deg)', opacity: .9 },
      { opacity: .85, offset: .6 },
      { transform: 'translate3d(' + drift + 'px,490px,0) rotate(' + (i % 2 ? -240 : 400) + 'deg)', opacity: 0 },
    ], { duration: 1100 + i % 5 * 130, delay: i * 17, easing: 'ease-in' });
  });
  Promise.all(animations).then(() => layer.remove());
}
