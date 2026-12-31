import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, DAILY_START, dayKey, dailySeed, neighbors, certify, solvable, newBoard, start,
  reveal, flag, hint, infer, snapshot, restore } from '../../frontend/assets/tram-do/engine.js';
import { FALLBACK } from '../../frontend/assets/tram-do/fallback.js';

test('Every first cell has a certified fallback, exact mine count and safe opening', () => {
  for (const [key, mode] of Object.entries(MODES)) {
    const links = neighbors(mode.size);
    for (const [first, seed] of FALLBACK[key].entries()) {
      const layout = certify(mode, first, seed, 1);
      assert.ok(layout, key + ' start ' + first);
      assert.equal(layout.mines.size, mode.count);
      assert.ok([first, ...links[first]].every(i => !layout.mines.has(i)));
      assert.ok(solvable(layout, first));
    }
    assert.equal(FALLBACK[key].length, mode.size ** 2);
  }
});

test('Daily changes at midnight Vietnam time and deterministically generates one board', () => {
  assert.equal(dayKey(Date.parse('2026-11-20T16:59:59Z')), '2026-11-20');
  assert.equal(dayKey(Date.parse('2026-11-20T17:00:00Z')), '2026-11-21');
  const a = newBoard('medium'), b = newBoard('medium'), seed = dailySeed('2026-11-21');
  start(a, DAILY_START, seed, FALLBACK.medium[DAILY_START]);
  start(b, DAILY_START, seed, FALLBACK.medium[DAILY_START]);
  assert.deepEqual(snapshot(a), snapshot(b));
  assert.equal(a.layout.clues[DAILY_START], 0);
});

test('Subset deductions use the difference between overlapping visible clues', () => {
  const links = [[2, 3], [2, 3, 4]];
  const clues = new Map([[0, 1], [1, 1]]);
  const result = infer(links, clues);
  assert.deepEqual(new Set(result.safe.get(4)), new Set([0, 1]));
  assert.equal(result.mines.size, 0);
});

test('Sonar ignores wrong flags and can solve a complete board at every difficulty', () => {
  for (const [key, mode] of Object.entries(MODES)) {
    const board = newBoard(key);
    const first = Math.floor(mode.size ** 2 / 2) + 2;
    start(board, first, 1554, FALLBACK[key][first]);
    const firstHint = hint(board);
    assert.equal(firstHint.action, 'open');
    flag(board, firstHint.index);
    let steps = 0;
    while (board.phase === 'playing') {
      assert.ok(steps++ < 300);
      const move = hint(board);
      assert.ok(move && move.sources.every(i => board.opened.has(i)));
      assert.equal(board.layout.mines.has(move.index), move.action === 'flag');
      if (move.action === 'open') reveal(board, move.index);
      else flag(board, move.index);
    }
    assert.equal(board.phase, 'won');
    assert.equal(board.opened.size, mode.size ** 2 - mode.count);
    assert.equal(hint(board), null);
  }
});

test('Flag protection, correct and wrong chord, loss and save/resume are stable', () => {
  const board = newBoard('easy');
  start(board, 0, 2, FALLBACK.easy[0]);
  const mine = [...board.layout.mines][0];
  flag(board, mine);
  assert.equal(reveal(board, mine), false);
  const resumed = restore(JSON.parse(JSON.stringify(snapshot(board))));
  assert.deepEqual(snapshot(resumed), snapshot(board));
  flag(resumed, mine);
  reveal(resumed, mine);
  assert.equal(resumed.phase, 'lost');
  assert.equal(restore(snapshot(resumed)).exploded, mine);
  assert.equal(flag(resumed, mine), false);

  const game = newBoard('medium');
  let cell;
  for (let seed = 1; seed <= 20 && cell === undefined; seed++) {
    Object.assign(game, newBoard('medium'));
    start(game, DAILY_START, seed, FALLBACK.medium[DAILY_START]);
    cell = [...game.opened].find(i => game.layout.clues[i] === 1 &&
      game.layout.links[i].some(j => !game.opened.has(j) && !game.layout.mines.has(j)));
  }
  assert.ok(Number.isInteger(cell));
  const around = game.layout.links[cell];
  const safe = around.find(i => !game.opened.has(i) && !game.layout.mines.has(i));
  const bomb = around.find(i => game.layout.mines.has(i));
  const wrong = restore(snapshot(game));
  flag(wrong, safe);
  reveal(wrong, cell);
  assert.equal(wrong.phase, 'lost');
  flag(game, bomb);
  assert.equal(reveal(game, cell), true);
  assert.ok(game.opened.has(safe));
  assert.notEqual(game.phase, 'lost');
  const bad = snapshot(game);
  bad.open.push(bomb);
  assert.equal(restore(bad), null);
});
