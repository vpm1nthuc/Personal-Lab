import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, RATES, accuracy, grade, initial, learn, lossAndGradient, limitFor, paramCount, steepest } from '../../frontend/assets/day-may/engine.js';

function trained(level, hidden, seed, rate, epochs) {
  const machine = { hidden, params: level.start && !hidden ? [...level.start] : initial(hidden, seed) };
  let used = 0;
  while (used < epochs) {
    learn(machine, level.train, RATES[rate]);
    used++;
    if (grade(level, { ...machine, epochs: used }).stars === 3) break;
  }
  return { ...machine, epochs: used };
}

test('Backpropagation matches a numerical gradient', () => {
  const points = LEVELS[5].train;
  for (const hidden of [0, 3]) {
    const params = initial(hidden, 4).map((v, i) => v + i / 20), { grad } = lossAndGradient(params, hidden, points);
    assert.equal(grad.length, paramCount(hidden));
    params.forEach((_, i) => {
      const at = d => lossAndGradient(params.map((v, k) => k === i ? v + d : v), hidden, points).loss;
      assert.ok(Math.abs((at(1e-5) - at(-1e-5)) / 2e-5 - grad[i]) < 1e-6, `h${hidden} p${i}`);
    });
  }
});

test('Hand-tuned lessons start unsolved and give three stars to a slider setting', () => {
  const answers = [[2, 0, 0], [2, 2, 0], [2.2, 2.6, -3.9], [2, -2, 0]];
  LEVELS.slice(0, 4).forEach((level, i) => {
    assert.equal(grade(level, { params: [0, 0, 0], hidden: 0 }).stars, 0, level.name);
    assert.ok(level.edits >= level.free.length);
    assert.equal(grade(level, { params: answers[i], hidden: 0, edits: level.free.length }).stars, 3, level.name);
  });
});

test('Following the hint solves every hand-tuned lesson', () => {
  for (const level of LEVELS.slice(0, 4)) {
    const params = [0, 0, 0];
    for (let i = 0; i < 400 && accuracy(params, 0, level.train) < level.goal; i++) {
      const { index, up } = steepest(level, params);
      params[index] += up ? 0.1 : -0.1;
      assert.ok(level.free.includes(index) && Math.abs(params[index]) <= limitFor(0, index));
    }
    assert.ok(accuracy(params, 0, level.train) >= level.goal, level.name);
  }
});

test('Every learning lesson can earn three stars within a few restarts', () => {
  for (const level of LEVELS.slice(4)) {
    let best = 0;
    for (let seed = 1; seed <= 4 && best < 3; seed++) for (const rate of [1, 2]) {
      if (best < 3) best = Math.max(best, grade(level, trained(level, level.neurons || 0, seed, rate, 600)).stars);
    }
    assert.equal(best, 3, level.name);
  }
});

test('The lessons teach what they claim', () => {
  // Learning speed matters in lesson 5.
  assert.ok(trained(LEVELS[4], 0, 1, 0, 600).epochs > LEVELS[4].epochs);
  // No straight line or single bend solves XOR, the band or the ring.
  for (const level of LEVELS.slice(5, 8)) for (const hidden of [0, 1]) for (let seed = 1; seed <= 3; seed++) {
    assert.equal(grade(level, trained(level, hidden, seed, 1, 600)).passed, false, level.name);
  }
  // A big machine trained for long memorises the wrong labels and does worse on the exam.
  const level = LEVELS[8], small = trained(level, 0, 1, 1, 200), big = { hidden: 8, params: initial(8, 3) };
  for (let i = 0; i < 1500; i++) learn(big, level.train, RATES[1]);
  assert.ok(accuracy(big.params, 8, level.train) > accuracy(small.params, 0, level.train));
  assert.ok(accuracy(big.params, 8, level.test) < accuracy(small.params, 0, level.test) - 0.08);
});
