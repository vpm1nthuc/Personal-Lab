import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../frontend/assets/ga-dem/index.html', import.meta.url), 'utf8');
const source = html.match(/<script id="game-core">([\s\S]*?)<\/script>/)[1];
const { GameState, CONFIG, FIELD, cellX } = vm.runInNewContext(source + '\n;({ GameState, CONFIG, FIELD, cellX })');
const DT = CONFIG.timing.step;

function stage({ sky = false } = {}) {
  const game = new GameState('firefly', () => 0.5);
  // Isolate the mechanic under test from scheduled opponents.
  game.waves = [{ at: 10000, spawns: [] }];
  game.pending = [];
  if (!sky) game.nextSky = Infinity;
  return game;
}

function advance(game, seconds) {
  for (let elapsed = 0; elapsed < seconds - 1e-9;) {
    const dt = Math.min(DT, seconds - elapsed);
    game.step(dt);
    elapsed += dt;
  }
}

test('Ga Đêm is an offline single file with four valid JavaScript sections', () => {
  const scripts = [...html.matchAll(/<script id="([^"]+)">([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 4);
  for (const [, name, code] of scripts) assert.doesNotThrow(() => new vm.Script(code, { filename: name }));
  assert.doesNotMatch(html, /<(?:script|img|audio|iframe|link)\b[^>]*(?:src|href)\s*=\s*["'][^#]/i);
  assert.equal(FIELD.width / FIELD.height, 16 / 9);
  assert.equal(FIELD.lanes * FIELD.columns, 45);
});

test('Prices, per-card cooldown, occupied cells and 25 percent refund', () => {
  const game = stage();
  assert.equal(game.energy, 100);
  assert.equal(game.place('battery', 2, 0), 'ok');
  assert.equal(game.energy, 50);
  assert.equal(game.place('shield', 2, 0), 'occupied');
  assert.equal(game.place('battery', 1, 0), 'cooldown');
  assert.equal(game.place('scout', 2, 1), 'energy');
  assert.equal(game.place('shield', 2, 8), 'ok');
  assert.equal(game.defenders[2][8].hp, 2500);
  assert.equal(game.remove(2, 0), 12);
  assert.equal(game.energy, 12);
  assert.equal(game.remove(2, 0), null);
  advance(game, 7);
  assert.equal(game.canPlace('battery', 0, 0), 'energy');
  assert.equal(game.canPlace('shield', 0, 0), 'cooldown');
});

test('Pins fall and expire, generators yield at ten seconds, and a flight credits exactly once', () => {
  const game = stage({ sky: true });
  game.place('battery', 4, 0);
  advance(game, 8.97);
  assert.equal(game.orbs.length, 0);
  advance(game, 1.01);
  assert.equal(game.orbs.filter(orb => orb.origin === 'sky').length, 1);
  assert.equal(game.orbs.filter(orb => orb.origin === 'unit').length, 0);
  advance(game, 0.07);
  const pin = game.orbs.find(orb => orb.origin === 'unit');
  assert.ok(pin);
  assert.equal(game.collect(pin.id), true);
  assert.equal(game.collect(pin.id), false);
  advance(game, 0.40);
  assert.equal(game.energy, 50);
  advance(game, 0.18);
  assert.equal(game.energy, 75);
  const sky = game.orbs.find(orb => orb.origin === 'sky').id;
  advance(game, 10);
  assert.ok(!game.orbs.some(orb => orb.id === sky));
  assert.equal(game.energy, 75);
});

test('Shooter ignores other lanes and targets the nearest live enemy ahead', () => {
  const game = stage();
  game.place('scout', 1, 4);
  const x = cellX(4);
  const behind = game.spawn('soot', 1, 1, x - 45);
  const otherLane = game.spawn('soot', 2, 1, x + 110);
  advance(game, 0.5);
  assert.equal(game.flushEvents().filter(e => e.type === 'fire').length, 0);
  const near = game.spawn('soot', 1, 1, x + 150);
  const far = game.spawn('soot', 1, 1, x + 280);
  advance(game, 0.65);
  assert.equal(near.hp, 180);
  assert.equal(far.hp, 200);
  assert.equal(behind.hp, 200);
  assert.equal(otherLane.hp, 200);
  advance(game, 1.5);
  assert.equal(near.hp, 160);
});

test('Double shooter fires two separate twenty-damage projectiles per cycle', () => {
  const game = stage();
  game.energy = 200;
  game.place('twins', 0, 0);
  const enemy = game.spawn('soot', 0, 1, cellX(0) + 70);
  advance(game, 0.12);
  assert.equal(game.flushEvents().filter(e => e.type === 'fire').length, 1);
  assert.equal(enemy.hp, 180);
  advance(game, 0.32);
  assert.equal(game.flushEvents().filter(e => e.type === 'fire').length, 1);
  assert.equal(enemy.hp, 160);
});

test('Armor absorbs damage first and its break carries overflow into core HP once', () => {
  const game = stage();
  const brass = game.spawn('brass', 1);
  const iron = game.spawn('iron', 2);
  assert.equal(brass.armor + brass.hp, 560);
  assert.equal(iron.armor + iron.hp, 1300);
  game.damage(iron, 1080);
  assert.equal(iron.armor, 20);
  assert.equal(iron.hp, 200);
  game.damage(iron, 35);
  assert.equal(iron.armor, 0);
  assert.equal(iron.hp, 185);
  game.damage(iron, 10);
  const events = game.flushEvents();
  assert.equal(events.filter(e => e.type === 'armor').length, 1);
  assert.ok(events.some(e => e.type === 'metal'));
  assert.ok(events.some(e => e.type === 'hit'));
});

test('Frost reduces both walking and attack rate, then expires at four seconds', () => {
  const game = stage();
  game.energy = 500;
  game.place('shield', 1, 0);
  const shield = game.defenders[1][0];
  const frosted = game.spawn('soot', 1, 1, shield.x + 45);
  const walker = game.spawn('soot', 2, 1, 800);
  game.damage(frosted, 20, { factor: 0.5, time: 4 });
  game.damage(walker, 20, { factor: 0.5, time: 4 });
  advance(game, 1);
  assert.ok(Math.abs(walker.x - (800 - CONFIG.physics.baseSpeed / 2)) < 0.02);
  assert.equal(frosted.state, 'ATTACKING');
  assert.equal(shield.hp, 2500);
  advance(game, 1.7);
  assert.equal(shield.hp, 2460);
  advance(game, 1.35);
  const marked = walker.x;
  advance(game, 1);
  assert.ok(Math.abs(marked - walker.x - CONFIG.physics.baseSpeed) < 0.02);
});

test('Vaulter crosses the first occupied square only, attacks the second and walks again if it is removed', () => {
  const game = stage();
  game.place('shield', 3, 5);
  game.place('battery', 3, 4);
  const front = game.defenders[3][5];
  const next = game.defenders[3][4];
  const runner = game.spawn('vault', 3, 1, front.x + 46);
  advance(game, 0.4);
  assert.equal(runner.state, 'VAULTING');
  advance(game, 1.65);
  assert.equal(front.hp, 2500);
  assert.equal(runner.state, 'ATTACKING');
  assert.equal(runner.target, next.id);
  assert.ok(next.hp < 300);
  const x = runner.x;
  game.remove(3, 4);
  advance(game, 1);
  assert.equal(runner.state, 'WALKING');
  assert.ok(Math.abs(x - runner.x - CONFIG.physics.baseSpeed) < 0.02);
  assert.equal(game.flushEvents().filter(e => e.type === 'vault').length, 1);
});

test('A boss deals 250 damage per strike and a 0.8-second bomb hits only its 3×3 region', () => {
  const game = stage();
  game.energy = 300;
  game.place('shield', 4, 2);
  const wall = game.defenders[4][2];
  const brute = game.spawn('engine', 4, 1, wall.x + 35);
  advance(game, 1.63);
  assert.equal(wall.hp, 2250);
  game.place('pulse', 2, 3);
  const x = cellX(3);
  const boss = game.spawn('engine', 1, 1, x + 35);
  const heavy = game.spawn('iron', 3, 1, x - 54);
  const wrongColumn = game.spawn('soot', 2, 1, x - 182);
  advance(game, 0.76);
  assert.equal(boss.hp, 1800);
  advance(game, 0.08);
  assert.equal(game.defenders[2][3], null);
  assert.equal(boss.hp, 0);
  assert.equal(heavy.hp, 0);
  assert.equal(brute.hp, 1800);
  assert.equal(wrongColumn.hp, 200);
});

test('One rescue train clears only its lane and a second breach on that lane loses', () => {
  const game = stage();
  game.spawn('soot', 0, 1, FIELD.exit + 0.1);
  game.spawn('engine', 0, 1, FIELD.entry);
  const nearby = game.spawn('soot', 1, 1, cellX(5));
  advance(game, 1.05);
  assert.equal(game.trains[0].mode, 'spent');
  assert.equal(game.enemies[0].length, 0);
  assert.equal(nearby.hp, 200);
  assert.equal(game.trains[1].mode, 'ready');
  game.spawn('soot', 0, 1, FIELD.exit + 0.1);
  advance(game, 0.13);
  assert.equal(game.phase, 'lost');
  assert.equal(game.lostRow, 0);
  assert.equal(game.flushEvents().filter(e => e.type === 'sweep').length, 1);
});

test('Endless raises pressure, retains a bounded queue and discards spent entities', () => {
  const game = new GameState('endless', () => 0.5);
  const warnings = [];
  let peak = 0;
  while (game.wave < 18) {
    game.step(0.17);
    for (const lane of game.enemies) for (const enemy of lane) game.damage(enemy, enemy.maxHp + enemy.maxArmor);
    game.bullets.push({ row: 0, x: FIELD.width + 3, damage: 20 });
    for (const event of game.flushEvents()) if (event.type === 'warning') warnings.push(event.number);
    peak = Math.max(peak, game.pending.length);
    assert.ok(game.generated.size <= 2);
    assert.ok(game.orbs.length <= 2);
    assert.ok(game.bullets.length <= 1);
  }
  assert.equal(game.phase, 'playing');
  assert.equal(game.clearedWaves, 17);
  assert.ok(peak <= CONFIG.endless.maxCount * 2);
  assert.deepEqual(warnings, [3, 6, 9, 12, 15, 18]);
  const veteran = game.spawn('soot', 0, game.wave);
  assert.ok(veteran.hp > 200 && veteran.speedScale > 1);
});

// Recorded legal placement schedules. The test only places allies and collects visible pins.
const WINNING_PLANS = {
  firefly: [
    [1,"battery",0,0],
    [281,"battery",0,1],
    [561,"battery",1,0],
    [841,"battery",1,1],
    [1113,"scout",2,2],
    [1265,"battery",3,0],
    [1505,"shield",1,5],
    [1625,"battery",4,0],
    [1833,"scout",1,2],
    [2025,"battery",4,1],
    [2185,"scout",3,2],
    [2305,"battery",2,0],
    [2465,"scout",3,1],
    [2553,"shield",0,5],
    [2705,"battery",2,1],
    [2849,"scout",4,2],
    [3129,"scout",4,3],
    [3273,"twins",0,2],
    [3625,"scout",1,3],
    [3985,"twins",2,2],
    [4721,"frost",2,3],
    [4729,"twins",2,4],
    [4969,"pulse",1,8]
  ],
  clock: [
    [1,"battery",0,0],
    [281,"battery",0,1],
    [561,"battery",1,0],
    [841,"battery",2,0],
    [1113,"scout",1,2],
    [1265,"battery",4,0],
    [1473,"shield",3,5],
    [1625,"battery",4,1],
    [1833,"scout",2,2],
    [2025,"battery",1,1],
    [2185,"scout",2,3],
    [2305,"shield",1,4],
    [2449,"battery",2,1],
    [2553,"scout",4,2],
    [2729,"battery",3,0],
    [2865,"scout",0,2],
    [3105,"shield",3,3],
    [3153,"scout",3,2],
    [3273,"pulse",1,3],
    [3633,"scout",3,1],
    [3785,"twins",0,3],
    [4049,"scout",2,4],
    [4329,"scout",1,3],
    [4649,"frost",4,0],
    [4657,"shield",2,5],
    [4889,"twins",4,0],
    [5169,"scout",4,0],
    [5433,"frost",4,2],
    [5673,"scout",4,3],
    [5977,"shield",0,5],
    [6049,"scout",3,4],
    [6193,"pulse",3,8],
    [6473,"scout",1,5],
    [6849,"battery",4,1]
  ],
  core: [
    [1,"battery",0,0],
    [281,"battery",0,1],
    [561,"battery",1,0],
    [841,"battery",1,1],
    [985,"shield",2,6],
    [1121,"battery",3,0],
    [1401,"battery",3,1],
    [1545,"scout",0,2],
    [1681,"battery",2,0],
    [1825,"shield",4,4],
    [1961,"battery",2,1],
    [2105,"scout",1,2],
    [2241,"battery",4,0],
    [2385,"scout",3,2],
    [2521,"battery",4,1],
    [2625,"shield",0,4],
    [2705,"scout",4,2],
    [2945,"pulse",2,6],
    [3105,"scout",2,2],
    [3385,"scout",3,3],
    [3393,"battery",1,0],
    [3665,"scout",2,3],
    [3689,"shield",4,1],
    [3945,"scout",1,3],
    [4225,"battery",1,1],
    [4273,"frost",0,0],
    [4625,"pulse",0,5],
    [4729,"shield",2,6],
    [5025,"scout",0,2],
    [5209,"frost",4,1],
    [5465,"scout",2,4],
    [5793,"scout",2,5],
    [5921,"shield",4,2],
    [6105,"pulse",1,6],
    [6385,"scout",3,4],
    [6649,"frost",1,4],
    [6785,"shield",1,6],
    [7233,"battery",0,1],
    [7513,"battery",4,0],
    [7793,"battery",4,1],
    [8217,"twins",3,3]
  ]
};

test('All three complete campaign missions can be won with the real economy and spawn tables', () => {
  for (const level of CONFIG.levels) {
    const game = new GameState(level.id, () => 0.5);
    const moves = WINNING_PLANS[level.id];
    let next = 0;
    const warnings = [];
    for (let tick = 1; tick < 16000 && game.phase === 'playing'; tick++) {
      game.step(DT);
      if (game.time < CONFIG.timing.prepare - DT) assert.equal(game.enemies.flat().length, 0);
      for (const pin of game.orbs) if (!pin.flying) game.collect(pin.id);
      while (moves[next]?.[0] === tick) {
        const [,type,row,col] = moves[next++];
        assert.equal(game.place(type,row,col), 'ok', level.name + ' at tick ' + tick);
      }
      const events = game.flushEvents();
      for (const event of events) if (event.type === 'warning') warnings.push(event.number);
    }
    assert.equal(game.phase, 'won', level.name);
    assert.equal(game.clearedWaves, level.waves.length);
    assert.equal(game.enemies.flat().length, 0);
    assert.equal(game.pending.length, 0);
    assert.equal(game.kills, level.waves.reduce((sum, wave) => sum + wave.spawns.length, 0));
    assert.deepEqual(warnings, Array.from(level.waves.flatMap((wave,i) => wave.huge ? [i+1] : [])));
    assert.ok(warnings.length >= 1 && warnings.length <= 2);
  }
});

test('Renderer caps particle bursts and releases completed particles, ghosts and blast rings', () => {
  const draw = html.match(/<script id="game-renderer">([\s\S]*?)<\/script>/)[1];
  const { Renderer } = vm.runInNewContext(source + draw + '\n;({ Renderer })', {
    document: { createElement: () => ({}) },
    window: { matchMedia: () => ({ matches: false }) },
  });
  const renderer = new Renderer({ getContext: () => ({}) });
  for (let i = 0; i < 90; i++) renderer.cue({ type: 'blast', row: 2, x: 400 });
  renderer.cue({ type:'death', enemy:{ x:400,row:2 } });
  assert.equal(renderer.particles.length, CONFIG.effects.particleLimit);
  renderer.advance(1);
  assert.equal(renderer.particles.length, 0);
  assert.equal(renderer.deaths.length, 0);
  assert.equal(renderer.waves.length, 0);
  assert.equal(renderer.shake, 0);
});

test('Rain charges once per credited pickup, heals one lane and slows enemies entering the rain', () => {
  const game = stage();
  game.place('scout', 2, 0);
  const cat = game.defenders[2][0];
  cat.hp = 30;
  assert.equal(game.waterLane(2), false);
  for (let i = 0; i < 5; i++) {
    const orb = game.makeOrb(400, 150, 'unit');
    assert.equal(game.collect(orb.id), true);
    assert.equal(game.collect(orb.id), false);
    advance(game, CONFIG.economy.flight + DT);
  }
  assert.equal(game.water, CONFIG.rain.pickups);
  assert.equal(game.waterLane(6), false);
  assert.equal(game.waterLane(2), true);
  assert.equal(cat.hp, 190);
  assert.equal(game.waterLane(2), false);
  const inside = game.spawn('soot', 2), outside = game.spawn('soot', 3);
  advance(game, 0.2);
  assert.ok(inside.x > outside.x);
  assert.equal(inside.slowUntil, game.rainUntil[2]);
  advance(game, CONFIG.rain.duration);
  assert.ok(game.time > inside.slowUntil);
});

test('The tall portrait field changes drawing only, so a battle runs exactly the same', () => {
  const run = tall => {
    const box = vm.runInNewContext(source + '\n;({ GameState, FIELD, shapeField, cellY })');
    box.shapeField(tall);
    assert.ok(box.cellY(4) + box.FIELD.cellH / 2 < box.FIELD.height);
    const game = new box.GameState('firefly', () => 0.5);
    game.place('scout', 2, 1);
    for (let i = 0; i < 2400; i++) game.step(DT);
    return { phase: game.phase, kills: game.kills, wave: game.wave, enemies: game.enemies.flat().map(e => [e.type, e.row, e.x, e.hp]) };
  };
  assert.equal(JSON.stringify(run(true)), JSON.stringify(run(false)));
});
