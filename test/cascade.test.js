// Run with: node --test   (Node 20+)
const test = require('node:test');
const assert = require('node:assert');
const E = require('../cascade/engine.js');

const POLICY = {
  none: { dilemma: () => null, act: () => {}, flash: () => null },
  auto: { dilemma: s => E.autoDilemma(s), act: s => E.SEATS.forEach(p => E.autoPlay(s, p)), flash: s => E.autoFlash(s) },
  lockdown: {
    dilemma: s => E.DILEMMAS[s.round].options[0],
    act: s => {
      for (const n of s.nodes) {
        if (['energy', 'public'].includes(n.sector)) E.doAction(s, 'cyber', 'shutdown', n.id);
        if (n.sector === 'health') E.doAction(s, 'hospital', 'isolate', n.id);
        if (n.sector === 'finance') E.doAction(s, 'regulator', 'freezeBank', n.id);
      }
      E.doAction(s, 'cloud', 'throttle');
      E.doAction(s, 'lab', 'killswitch');
    },
    flash: s => E.FLASHES[s.flash.id].options[0]
  }
};

function play(seed, pol, difficulty) {
  const s = E.createGame({ seed, difficulty: difficulty || 'standard' });
  while (!s.over) {
    E.startRound(s); if (s.over) break;
    E.resolveDilemma(s, pol.dilemma(s)); if (s.over) break;
    for (let t = 0; t < E.TICKS && !s.over; t++) {
      if (t === 1 || t === 7) pol.act(s);
      const r = E.tick(s);
      if (r.flash && r.flash.owner && !r.flash.done) E.resolveFlash(s, pol.flash(s));
    }
    if (!s.over) E.endRound(s);
  }
  return s;
}

function opsGame(seed) {
  const s = E.createGame({ seed });
  E.startRound(s);
  E.resolveDilemma(s, E.DILEMMAS[1].options[0]);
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

test('same seed and same play give the same game', () => {
  const a = play(99, POLICY.auto), b = play(99, POLICY.auto);
  assert.deepStrictEqual(a.outcome, b.outcome);
  assert.deepStrictEqual(a.meters, b.meters);
});

test('doing nothing loses: a red line breaks', () => {
  for (let i = 1; i <= 30; i++) {
    const s = play(i, POLICY.none);
    assert.strictEqual(s.outcome.kind, 'collapse', 'seed ' + i);
  }
});

test('locking everything down also loses: shutdowns cause harm too', () => {
  for (let i = 1; i <= 30; i++) assert.strictEqual(play(i, POLICY.lockdown).outcome.kind, 'collapse', 'seed ' + i);
});

test('competent play survives sometimes, and drill is easier than crisis', () => {
  const rate = d => { let w = 0; for (let i = 1; i <= 150; i++) if (play(i, POLICY.auto, d).outcome.kind !== 'collapse') w++; return w / 150; };
  const drill = rate('drill'), std = rate('standard'), crisis = rate('crisis');
  assert.ok(std > 0.15 && std < 0.85, 'standard survival ' + std);
  assert.ok(drill > crisis, `drill ${drill} vs crisis ${crisis}`);
});

test('actions need operations phase and action points', () => {
  const s = E.createGame({ seed: 3 });
  E.startRound(s);
  assert.strictEqual(E.doAction(s, 'lab', 'investigate', 0).ok, false);
  E.resolveDilemma(s, 'yank');
  assert.strictEqual(s.phase, 'ops');
  const node = s.nodes.find(n => n.sector === 'logistics').id;
  assert.ok(E.doAction(s, 'lab', 'investigate', node).ok);
  assert.ok(E.doAction(s, 'lab', 'investigate', node).ok);
  assert.ok(E.doAction(s, 'lab', 'investigate', node).ok);
  assert.strictEqual(s.ap.lab, 0);
  assert.strictEqual(E.doAction(s, 'lab', 'investigate', node).ok, false);
});

test('seats can only act on organisations in their domain', () => {
  const s = opsGame(4);
  const health = s.nodes.find(n => n.sector === 'health').id;
  const finance = s.nodes.find(n => n.sector === 'finance').id;
  assert.ok(E.doAction(s, 'hospital', 'isolate', health).ok);
  assert.strictEqual(E.doAction(s, 'hospital', 'isolate', finance).ok, false);
  assert.ok(E.doAction(s, 'researcher', 'investigate', finance).ok);
});

test('once-only actions cannot be repeated', () => {
  const s = opsGame(5);
  assert.ok(E.doAction(s, 'regulator', 'mandate').ok);
  s.ap.regulator = 3;
  assert.strictEqual(E.doAction(s, 'regulator', 'mandate').ok, false);
});

test('kill switch stops all spread for the rest of the period', () => {
  const s = opsGame(6);
  s.ap.lab = 3;
  assert.ok(E.doAction(s, 'lab', 'killswitch').ok);
  const before = s.nodes.filter(n => n.infected).length;
  for (let t = 0; t < E.TICKS; t++) { const r = E.tick(s); assert.strictEqual(r.transmissions.length, 0); if (r.flash && r.flash.owner) E.resolveFlash(s, null); }
  assert.ok(s.nodes.filter(n => n.infected).length <= before);
});

test('the worm shifts away from filtered channels', () => {
  const s = opsGame(7);
  const before = s.weights.docs;
  s.filters.docs = 0.9;
  for (let t = 0; t < E.TICKS; t++) { const r = E.tick(s); if (r.flash && r.flash.owner) E.resolveFlash(s, null); }
  E.endRound(s);
  assert.ok(s.weights.docs < before, `docs weight ${before} -> ${s.weights.docs}`);
});

test('an unanswered decision falls back to its timeout default', () => {
  const s = E.createGame({ seed: 8 });
  E.startRound(s);
  const r = E.resolveDilemma(s, null);
  assert.ok(r.timedOut);
  assert.strictEqual(r.choice, E.DILEMMAS[1].timeout);
});

test('collapse voids winners; survival names at least one', () => {
  let sawWin = false, sawCollapse = false;
  for (let i = 1; i <= 40; i++) {
    const s = play(i, POLICY.auto);
    if (s.outcome.kind === 'collapse') { sawCollapse = true; assert.deepStrictEqual(s.outcome.winners, []); }
    else { sawWin = true; assert.ok(s.outcome.winners.length >= 1); }
  }
  assert.ok(sawWin && sawCollapse);
});

test('level result matches the Final Boss interface', () => {
  const s = play(11, POLICY.auto);
  const r = E.levelResult(s);
  assert.strictEqual(r.level, 'cascade');
  assert.ok(r.outcome && r.outcome.grade);
  assert.deepStrictEqual(Object.keys(r.adversaryMemory).sort(), E.CHANNELS.slice().sort());
  assert.ok(Array.isArray(r.decisions) && r.decisions.length > 0);
});

test('wildcard draft: three distinct cards, deterministic per seed', () => {
  const a = opsGame(21), b = opsGame(21);
  const ha = E.drawWildcards(a), hb = E.drawWildcards(b);
  assert.deepStrictEqual(ha, hb);
  assert.strictEqual(new Set(ha).size, 3);
  ha.forEach(k => assert.ok(E.WILDCARDS[k]));
});

test('an unpicked wildcard is still played: fate chooses from the hand', () => {
  const s = opsGame(22);
  const hand = E.drawWildcards(s);
  const r = E.playWildcard(s, null);
  assert.ok(r.timedOut && hand.includes(r.id));
  assert.strictEqual(s.mods.wild, r.id);
});

test('overclock adds an action point to every seat; gamble flips a coin', () => {
  const s = opsGame(23);
  s.wildHand = ['overclock', 'gamble', 'campaign'];
  E.playWildcard(s, 'overclock');
  E.SEATS.forEach(p => assert.strictEqual(s.ap[p], 4));
  s.wildHand = ['gamble', 'campaign', 'hotfix'];
  const r = E.playWildcard(s, 'gamble');
  assert.ok(r.coin === 'heads' || r.coin === 'tails');
});

test('honeypot catches the next transmissions the moment they happen', () => {
  let caught = 0;
  for (let seed = 30; seed < 60 && !caught; seed++) {
    const s = opsGame(seed);
    s.wildHand = ['honeypot', 'campaign', 'hotfix'];
    E.playWildcard(s, 'honeypot');
    for (let t = 0; t < E.TICKS; t++) {
      const r = E.tick(s);
      r.transmissions.filter(x => x.caught).forEach(x => { caught++; assert.ok(s.nodes[x.to].detected); assert.ok(x.visible); });
      if (r.flash && r.flash.owner) E.resolveFlash(s, null);
    }
  }
  assert.ok(caught > 0);
});

test('field orders adjust meters (never below zero) and are logged', () => {
  const s = opsGame(24);
  E.adjust(s, { fraud: -500, trust: 3, ap: 1 }, 'call-back check');
  assert.strictEqual(s.meters.fraud, 0);
  assert.strictEqual(s.ap.lab, 4);
  assert.ok(s.history.some(h => h.type === 'field'));
  const before = s.scores.cyber;
  E.award(s, 'cyber', 1, 0, 'backed the call');
  assert.strictEqual(s.scores.cyber, before + 1);
});
