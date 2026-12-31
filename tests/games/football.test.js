import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, simulate, bestPlan, starsFor } from '../../frontend/assets/bong-vong/engine.js';
import { migrateCatalog } from '../../frontend/src/app/catalog.js';
import { validateBackup } from '../../frontend/src/app/store.js';

test('All football puzzles can earn three stars from an empty plan', () => {
  assert.equal(LEVELS.length, 18);
  for (const level of LEVELS) {
    const plan = bestPlan(level);
    assert.ok(plan, level.name);
    const play = simulate(level, plan.aim, plan.rotations, plan.delay);
    assert.equal(play.outcome, 'goal', level.name);
    assert.equal(play.ring, level.gates.length, level.name);
    assert.equal(starsFor(level, play, plan.rotations), 3, level.name);
    assert.deepEqual(play, plan.play);
  }
});

test('Added puzzles need every ring, their full number of turns and any wait they announce', () => {
  for (const level of LEVELS.slice(8)) {
    const cells = [level.start, ...level.gates, ...level.pads].map(p => p.x + ',' + p.y);
    for (const wall of level.walls) assert.ok(!cells.includes(wall.x + ',' + wall.y), level.name);
    let fewest = Infinity;
    const waits = new Set();
    for (let code = 0; code < 3 ** level.pads.length; code++) {
      const rotations = level.pads.map((_, i) => [0, -1, 1][Math.floor(code / 3 ** i) % 3]);
      for (let aim = 0; aim < 3; aim++) for (let delay = 0; delay <= (level.delays ? 2 : 0); delay++) {
        if (simulate(level, aim, rotations, delay).outcome !== 'goal') continue;
        fewest = Math.min(fewest, rotations.filter(Boolean).length);
        waits.add(delay);
      }
    }
    assert.equal(fewest, level.par, level.name);
    if (level.delays) assert.ok(!waits.has(0), level.name);
  }
});

test('A ball in the goal square stays locked with gates hit in the wrong order', () => {
  const level = LEVELS[0];
  const reversed = { ...level, gates: [...level.gates].reverse() };
  const shot = simulate(reversed, 1);
  assert.equal(shot.outcome, 'locked');
  assert.equal(shot.ring, 1);
  assert.equal(starsFor(reversed, shot, []), 0);
});

test('Bank shot uses the side wall and a different kick timing beats the keeper', () => {
  const rebound = simulate(LEVELS[1], 2);
  assert.equal(rebound.bounces, 1);
  assert.equal(rebound.outcome, 'goal');
  assert.equal(simulate(LEVELS[4], 1, [], 0).outcome, 'guard');
  assert.equal(simulate(LEVELS[4], 1, [], 1).outcome, 'goal');
  assert.equal(simulate(LEVELS[4], 1, [], 2).outcome, 'guard');
});

test('Catalog upgrades stored bundled chess while keeping user HTML and data', () => {
  const seeds = [{ id: 'bong-vong', asset: 'bong-vong' }, { id: 'chess', asset: 'chess' }];
  const html = '<title>Góc Cờ · Cờ vua pastel</title><script id="chess-lib"></script>goc-co-pro-lobby';
  const old = { catalogRevision: 4, projects: [{ id: 'chess', html, notes: 'ghi chú' }] };
  migrateCatalog(old, seeds);
  assert.equal(old.projects.find(p => p.id === 'chess').asset, 'chess');
  assert.equal(old.projects.find(p => p.id === 'chess').html, html);
  assert.equal(old.projects.find(p => p.id === 'chess').notes, 'ghi chú');
  assert.equal(old.projects.filter(p => p.id === 'bong-vong').length, 1);
  const custom = { catalogRevision: 4, projects: [{ id: 'chess', html: '<h1>Game riêng</h1>' }] };
  migrateCatalog(custom, seeds);
  assert.equal(custom.projects.find(p => p.id === 'chess').asset, undefined);
});

test('A v3 backup without sources can still be imported', () => {
  const migrated = validateBackup({ version: 3, projects: [], notes: 'Giữ ghi chú' });
  assert.equal(migrated.notes, 'Giữ ghi chú');
  assert.ok(migrated.sources.length);
});
