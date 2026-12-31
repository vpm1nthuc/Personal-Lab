export const MODES = {
  easy: { label: 'Nông', size: 8, count: 8 },
  medium: { label: 'Sâu', size: 10, count: 15 },
  hard: { label: 'Vực', size: 12, count: 24 },
};
export const DAILY_START = 44;

// UTC+7 makes the same daily puzzle available worldwide at midnight in Vietnam.
export function dayKey(time = Date.now()) {
  return new Date(time + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
export function dailySeed(day) {
  return Number(day.replaceAll('-', '')) >>> 0;
}
export function neighbors(size) {
  return Array.from({ length: size ** 2 }, (_, index) => {
    const x = index % size, y = Math.floor(index / size), around = [];
    for (let row = Math.max(0, y - 1); row <= Math.min(size - 1, y + 1); row++) {
      for (let col = Math.max(0, x - 1); col <= Math.min(size - 1, x + 1); col++) {
        if (row !== y || col !== x) around.push(row * size + col);
      }
    }
    return around;
  });
}
function random(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
function makeLayout(mode, first, seed) {
  const { size, count } = mode;
  const links = neighbors(size);
  const reserved = new Set([first, ...links[first]]);
  const candidates = links.map((_, i) => i).filter(i => !reserved.has(i));
  const sample = random(seed);
  const mines = new Set();
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(sample() * (candidates.length - i));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    mines.add(candidates[i]);
  }
  return { links, mines, clues: links.map(around => around.filter(i => mines.has(i)).length) };
}
function spread(layout, opened, protectedCells, from) {
  const queue = [...from];
  let added = 0;
  for (let next = 0; next < queue.length; next++) {
    const i = queue[next];
    if (opened.has(i) || protectedCells.has(i) || layout.mines.has(i)) continue;
    opened.add(i);
    added++;
    if (!layout.clues[i]) queue.push(...layout.links[i]);
  }
  return added;
}

// All facts used here come from open numbers. Player flags are never evidence.
export function infer(links, visibleClues) {
  const mines = new Map();
  const safe = new Map();
  let changed = true;
  while (changed) {
    changed = false;
    const constraints = [];
    const mark = (cells, count, sources) => {
      if (!cells.length || (count !== 0 && count !== cells.length)) return;
      const facts = count === 0 ? safe : mines;
      for (const i of cells) {
        if (facts.has(i)) continue;
        facts.set(i, sources);
        changed = true;
      }
    };
    for (const [i, clue] of visibleClues) {
      const hidden = links[i].filter(k => !visibleClues.has(k));
      const unknown = hidden.filter(k => !mines.has(k) && !safe.has(k));
      const count = clue - hidden.filter(k => mines.has(k)).length;
      const sources = [...new Set([i, ...hidden.flatMap(k => mines.get(k) || safe.get(k) || [])])];
      if (count === 0 || count === unknown.length) mark(unknown, count, sources);
      else if (count > 0 && count < unknown.length) constraints.push({ unknown, count, sources });
    }
    if (changed) continue;
    // If one clue's unknown neighbors are a subset of another's, subtract them.
    for (const a of constraints) {
      for (const b of constraints) {
        if (a.unknown.length >= b.unknown.length || !a.unknown.every(i => b.unknown.includes(i))) continue;
        const rest = b.unknown.filter(i => !a.unknown.includes(i));
        mark(rest, b.count - a.count, [...new Set([...a.sources, ...b.sources])]);
      }
    }
  }
  return { safe, mines };
}
const visible = (layout, opened) => new Map([...opened].map(i => [i, layout.clues[i]]));
export function solvable(layout, first) {
  const opened = new Set();
  const empty = new Set();
  spread(layout, opened, empty, [first]);
  const target = layout.links.length - layout.mines.size;
  while (opened.size < target) {
    const facts = infer(layout.links, visible(layout, opened));
    if (!spread(layout, opened, empty, facts.safe.keys())) return false;
  }
  return true;
}

export function certify(mode, first, seed, maxTries = 96) {
  // A deterministic sequence makes the daily challenge repeatable.
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const candidate = (seed + Math.imul(attempt, 0x9e3779b9)) >>> 0;
    const layout = makeLayout(mode, first, candidate);
    if (solvable(layout, first)) return { ...layout, seed: candidate };
  }
  return null;
}

export function newBoard(modeKey) {
  return { modeKey, mode: MODES[modeKey], layout: null, first: -1,
    opened: new Set(), flags: new Set(), exploded: -1, phase: 'ready' };
}
export function start(board, first, seed, fallbackSeed = 0) {
  if (board.phase !== 'ready' || !Number.isInteger(first) || first < 0 || first >= board.mode.size ** 2) return false;
  const layout = certify(board.mode, first, seed) || certify(board.mode, first, fallbackSeed, 1);
  if (!layout) return false;
  board.first = first;
  board.layout = layout;
  board.phase = 'playing';
  reveal(board, first);
  return true;
}
export function flag(board, index) {
  if (board.phase !== 'playing' || !board.layout.links[index] || board.opened.has(index)) return false;
  if (board.flags.has(index)) board.flags.delete(index);
  else board.flags.add(index);
  return true;
}
export function reveal(board, index) {
  if (board.phase !== 'playing' || !board.layout.links[index] || board.flags.has(index)) return false;
  const { layout, opened, flags } = board;
  let targets = [index];
  if (opened.has(index)) {
    const around = layout.links[index];
    if (!layout.clues[index] || around.filter(i => flags.has(i)).length !== layout.clues[index]) return false;
    targets = around.filter(i => !flags.has(i) && !opened.has(i));
  }
  if (!targets.length) return false;
  const mine = targets.find(i => layout.mines.has(i));
  if (mine !== undefined) {
    board.exploded = mine;
    board.phase = 'lost';
  } else {
    spread(layout, opened, flags, targets);
    if (opened.size === layout.links.length - layout.mines.size) board.phase = 'won';
  }
  return true;
}
export function hint(board) {
  if (board.phase !== 'playing') return null;
  const facts = infer(board.layout.links, visible(board.layout, board.opened));
  for (const [index, sources] of facts.safe) {
    if (!board.flags.has(index)) return { index, sources, action: 'open' };
  }
  for (const [index, sources] of facts.safe) {
    if (board.flags.has(index)) return { index, sources, action: 'unflag' };
  }
  for (const [index, sources] of facts.mines) {
    if (!board.flags.has(index)) return { index, sources, action: 'flag' };
  }
  return null;
}
export function snapshot(board) {
  return {
    modeKey: board.modeKey, first: board.first, seed: board.layout?.seed,
    open: [...board.opened], flags: [...board.flags], exploded: board.exploded,
  };
}
export function restore(data) {
  const mode = Object.hasOwn(MODES, data?.modeKey) && MODES[data.modeKey];
  if (!mode) return null;
  const board = newBoard(data.modeKey);
  if (data.first === -1) return board;
  const area = mode.size ** 2;
  const validIndex = i => Number.isInteger(i) && i >= 0 && i < area;
  if (!validIndex(data.first) || !Number.isInteger(data.seed) || data.seed < 0 || data.seed > 0xffffffff ||
      !Array.isArray(data.open) || data.open.length > area || !data.open.includes(data.first) ||
      !Array.isArray(data.flags) || data.flags.length > area ||
      data.open.some(i => !validIndex(i)) || data.flags.some(i => !validIndex(i))) return null;
  const layout = { ...makeLayout(mode, data.first, data.seed), seed: data.seed };
  const opened = new Set(data.open), flags = new Set(data.flags);
  if ([...opened].some(i => layout.mines.has(i) || flags.has(i)) ||
      (data.exploded !== -1 && !layout.mines.has(data.exploded))) return null;
  Object.assign(board, {
    first: data.first, layout, opened, flags, exploded: data.exploded,
    phase: data.exploded !== -1 ? 'lost' : opened.size === area - mode.count ? 'won' : 'playing',
  });
  return board;
}
