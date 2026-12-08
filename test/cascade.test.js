// Run with: node --test   (Node 20+)
const test = require('node:test');
const assert = require('node:assert');
const E = require('../cascade/engine.js');

function play(seed, policy) {
  const s = E.createGame({ seed });
  while (!s.over) { E.startRound(s); E.resolveRound(s, policy(s)); }
  return s;
}

test('world has 72 organisations across 6 sectors and a detected patient zero', () => {
  const s = E.createGame({ seed: 1 });
  assert.strictEqual(s.nodes.length, 72);
  E.SECTORS.forEach(sec => assert.strictEqual(s.nodes.filter(n => n.sector === sec).length, 12));
  const z = s.nodes[s.patientZero];
  assert.ok(z.infected && z.detected && z.sector === 'logistics');
  assert.ok(s.edges.length > 72);
});

test('same seed and same orders give the same game', () => {
  const pol = s => ({ lab: { action: 'patch', param: 'docs' }, cyber: { action: 'sensors' } });
  const a = play(99, pol), b = play(99, pol);
  assert.deepStrictEqual(a.outcome, b.outcome);
  assert.strictEqual(a.harm, b.harm);
});

test('doing nothing collapses the world', () => {
  let collapses = 0;
  for (let i = 1; i <= 50; i++) if (play(i, () => ({})).outcome.kind === 'collapse') collapses++;
  assert.ok(collapses >= 45, `expected near-certain collapse, got ${collapses}/50`);
});

test('locking everything down also collapses: shutdowns cause harm too', () => {
  const lock = s => ({ hospital: { action: 'isolate' }, regulator: { action: 'halt' }, cloud: { action: 'throttle' },
    cyber: { action: 'shutdown', param: E.SECTORS[s.round % 6] }, lab: { action: 'patch', param: s.dominant }, researcher: { action: 'tool' } });
  let collapses = 0;
  for (let i = 1; i <= 30; i++) if (play(i, lock).outcome.kind === 'collapse') collapses++;
  assert.ok(collapses >= 25, `lockdown should usually fail, got ${collapses}/30`);
});

test('the adversary shifts away from filtered channels', () => {
  const s = E.createGame({ seed: 5 });
  E.startRound(s);
  const before = s.weights.docs;
  E.resolveRound(s, { lab: { action: 'patch', param: 'docs' } });
  assert.ok(s.weights.docs < before, 'docs weight should fall after docs is patched');
});

test('once-only actions cannot be repeated', () => {
  const s = E.createGame({ seed: 3 });
  E.startRound(s);
  E.resolveRound(s, { lab: { action: 'killswitch' } });
  assert.strictEqual(E.isAvailable(s, 'lab', 'killswitch'), false);
  E.startRound(s);
  const r = E.resolveRound(s, { lab: { action: 'killswitch' } });
  assert.strictEqual(r.orders.lab.action, 'pass');
  assert.strictEqual(r.orders.lab.refused, 'killswitch');
});

test('kill switch stops all spread that round', () => {
  const s = E.createGame({ seed: 11 });
  E.startRound(s);
  const r = E.resolveRound(s, { lab: { action: 'killswitch' } });
  assert.strictEqual(r.transmissions.length, 0);
});

test('publishing before Halcyon discloses exposes the lab', () => {
  const s = E.createGame({ seed: 2 });
  E.startRound(s);
  const r = E.resolveRound(s, { researcher: { action: 'publish' } });
  assert.ok(s.flags.labExposed);
  assert.ok(r.events.some(e => e.kind === 'lab-exposed'));
  const s2 = E.createGame({ seed: 2 });
  E.startRound(s2);
  E.resolveRound(s2, { researcher: { action: 'publish' }, lab: { action: 'disclose' } });
  assert.ok(!s2.flags.labExposed, 'same-round disclosure is not exposure');
});

test('collapse voids winners; survival names at least one', () => {
  const dead = play(1, () => ({}));
  assert.strictEqual(dead.outcome.kind, 'collapse');
  assert.deepStrictEqual(dead.outcome.winners, []);
  const smart = s => ({ lab: { action: s.round === 1 ? 'disclose' : 'patch', param: s.dominant }, hospital: { action: s.round % 2 ? 'share' : 'restore' },
    cyber: { action: 'sensors' }, cloud: { action: s.round % 2 ? 'quarantine' : 'egress' }, regulator: { action: s.round === 2 ? 'breakers' : 'reassure' },
    researcher: { action: s.round === 1 ? 'coordinate' : (s.round === 4 ? 'publish' : 'tool') } });
  let found = false;
  for (let i = 1; i <= 30 && !found; i++) { const s = play(i, smart); if (s.outcome.kind === 'survived') { found = true; assert.ok(s.outcome.winners.length >= 1); } }
  assert.ok(found, 'cooperative play should survive in some seeds');
});

test('level result matches the Final Boss interface', () => {
  const s = play(4, () => ({ cloud: { action: 'egress' } }));
  const r = E.levelResult(s);
  assert.strictEqual(r.level, 'cascade');
  assert.ok(r.outcome && r.adversaryMemory && Array.isArray(r.decisions));
  assert.strictEqual(r.decisions.length, s.round);
  E.CHANNELS.forEach(c => assert.ok(c in r.adversaryMemory));
});
