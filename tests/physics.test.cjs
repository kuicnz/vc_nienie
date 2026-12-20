const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Load the two classic scripts in their own global scope, without a browser.
const scope = vm.createContext({});
for (const file of ['toys.js', 'physics.js']) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), scope, { filename: file });
}
const { Toys, Squishy } = vm.runInContext('({ Toys, Squishy })', scope);

function setup(kind) {
  vm.runInContext('Math.random = Toys.random(777)', scope);
  const index = Toys.catalog.findIndex((toy) => toy.kind === kind);
  const events = [];
  const model = new Squishy(index, (_, count) => events.push(count));
  model.press(1, 0, 0, 0.5);
  const finger = model.touches.get(1);
  function advance(frames) {
    for (let i = 0; i < frames; i++) model.step();
  }
  return { model, finger, advance, events };
}

for (const { kind } of Toys.catalog) {
  test(kind + ' compresses on a tap and only fractures at the contact patch', () => {
    const { model, finger, advance, events } = setup(kind);
    advance(8);
    assert.ok(model.nodes.some((p) => p.depth > 0.1));
    finger.up = true;
    advance(30);
    assert.equal(model.broken, 0);
    assert.ok(model.nodes.every((p) => p.depth === 0));

    model.press(2, 0, 0, 0.5);
    advance(12);
    assert.equal(model.broken, 0);
    advance(20);
    const first = model.broken;
    assert.ok(first > 0);
    advance(300);
    assert.equal(model.broken, first);
    assert.deepEqual(events, [first]);
    assert.ok(model.cells.every((c) => !c.age || (Math.hypot(c.u, c.v) < 44 && c.lining === 1)));
    model.touches.get(2).tx = 90;
    advance(15);
    assert.ok(model.broken > first);
  });
}

test('clay keeps a thumbprint, jelly rebounds without spraying drops', () => {
  for (const kind of ['clay', 'jelly']) {
    const { model, finger, advance } = setup(kind);
    const depth = () => Math.max(...model.particles.filter((p) => p.free).map((p) => Math.abs(p.z)));
    advance(45);
    assert.ok(depth() > 0.45);
    assert.equal(model.drops.length, 0);
    finger.up = true;
    advance(160);
    assert.ok(kind === 'clay' ? depth() > 0.4 : depth() < 0.01);
  }
});

test('yolk stiffens on a fast swipe and relaxes when held still', () => {
  const { model, finger, advance } = setup('starch');
  const jam = () => Math.max(...model.particles.map((p) => p.jam));
  advance(35);
  assert.equal(jam(), 0);
  finger.tx = 45;
  advance(2);
  assert.ok(jam() > 0.65);
  advance(48);
  assert.ok(jam() < 0.01);
});

test('juice spreads farther than cream under the same pressure', () => {
  function spread(kind) {
    const { model, advance } = setup(kind);
    advance(65);
    const free = model.particles.filter((p) => p.free);
    return free.reduce((sum, p) => sum + Math.hypot(p.x - p.u, p.y - p.v), 0) / free.length;
  }
  assert.ok(spread('juice') > spread('cream') * 1.5);
});

test('pulling the seal stretches the film without crushing the toy', () => {
  const { model, advance } = setup('cream');
  model.touches.clear();
  model.press(1, -120, -235, 0.5);
  const grip = model.touches.get(1);
  grip.tx = 150;
  advance(50);
  assert.ok(grip.dragX > 30 && grip.dragX < 64);
  assert.equal(model.broken, 0);
  grip.up = true;
  advance(30);
  assert.equal(model.touches.size, 0);
});
