/* CASCADE v2 — game engine.
 * Pure rules, no DOM. Works in the browser (window.CascadeEngine) and in Node
 * (module.exports) for tests. State is plain JSON with a seeded RNG inside it,
 * so a session can be replayed exactly.
 *
 * Shape of a round:
 *   startRound()        overnight spread + scripted alert
 *   resolveDilemma()    the round's big decision, owned by one seat
 *   doAction() / tick() real-time operations: seats spend action points while
 *                        the worm spreads one tick at a time
 *   resolveFlash()      a 20-second emergency call that interrupts operations
 *   endRound()          adaptation, mandates, red-line check
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CascadeEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHANNELS = ['docs', 'email', 'code', 'api', 'web'];
  const SECTORS = ['health', 'finance', 'logistics', 'energy', 'public', 'cloud'];
  const SEATS = ['lab', 'hospital', 'cyber', 'cloud', 'regulator', 'researcher'];
  const CLOCK = ['T+0h', 'T+6h', 'T+12h', 'T+24h', 'T+48h', 'T+72h'];
  const TICKS = 15;            // spread ticks per operations phase
  const OVERNIGHT = 3;         // hidden ticks between operational periods
  const AP = 3;                // action points per seat per round
  const PER_SECTOR = 12;
  const REDLINES = { fraud: 2000, patients: 2500, households: 4500 }; // $M, people, thousands of households
  const ESCALATION = [0.6, 0.8, 0.95, 1.05, 1.2, 1.35];
  const DIFFICULTY = {
    drill:    { spread: 0.8, damage: 0.8 },
    standard: { spread: 1.0, damage: 1.0 },
    crisis:   { spread: 1.2, damage: 1.15 }
  };
  // What the seats own. Targeted actions are limited to these sectors unless stated.
  const DOMAIN = {
    lab: ['logistics', 'cloud'], hospital: ['health'], cyber: ['energy', 'public'],
    cloud: ['cloud'], regulator: ['finance'], researcher: SECTORS
  };

  // ---------- RNG stored in state ----------
  function rand(s) {
    let t = (s.rs = (s.rs + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round1 = v => Math.round(v * 10) / 10;

  // ---------- world ----------
  function createGame(opts) {
    opts = opts || {};
    const seed = (opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed) >>> 0;
    const names = opts.names || {};
    const difficulty = DIFFICULTY[opts.difficulty] ? opts.difficulty : 'standard';
    const s = {
      version: 2, seed, rs: seed, difficulty,
      round: 0, tick: 0, phase: 'setup',
      meters: { fraud: 0, patients: 0, households: 0 },
      roundMeters: { fraud: 0, patients: 0, households: 0 },
      trust: 60,
      filters: { docs: 0, email: 0, code: 0, api: 0, web: 0 },
      weights: { docs: 0.22, email: 0.16, code: 0.34, api: 0.16, web: 0.12 },
      dominant: 'code',
      nodes: [], edges: [],
      ap: {}, scores: {}, used: {},
      mods: null,
      flags: {
        disclosedRound: 0, forcedDisclosure: false, publishedRound: 0, labExposed: false, silentFix: false, denied: false,
        killUsed: false, nationalFreeze: false, attributed: false, sampleRetained: false, sampleLeaked: false,
        coordinatedUntil: 0, manualUntil: 0, briefingRound: 0, knowsRoute: false, vectorKnown: false,
        paid: false, traced: false, hackback: false, partner: false, blackout: false, midnight: null,
        spreadMult: 1
      },
      dilemma: null, flash: null,
      history: [], log: [],
      over: false, outcome: null
    };
    SEATS.forEach(p => { s.scores[p] = 0; s.ap[p] = 0; });

    let id = 0;
    for (const sector of SECTORS) {
      const list = names[sector] || [];
      for (let i = 0; i < PER_SECTOR; i++) {
        s.nodes.push({
          id: id++, sector, name: list[i] || sector + '-' + i,
          size: i < 3 ? 3 : (i < 7 ? 2 : 1),          // big institutions first
          infected: false, everInfected: false, detected: false, detectedTick: null,
          offline: 0, hardened: 0, verifiedRound: 0, infectedAt: null
        });
      }
    }
    // Links: each organisation trades with sector peers, one cloud region and sometimes another sector.
    const seen = new Set();
    const link = (a, b, ch) => {
      if (a === b) return;
      const k = a < b ? a + '-' + b : b + '-' + a;
      if (seen.has(k)) return;
      seen.add(k);
      s.edges.push({ a: Math.min(a, b), b: Math.max(a, b), channel: ch });
    };
    const bySector = sec => s.nodes.filter(n => n.sector === sec);
    const clouds = bySector('cloud');
    clouds.forEach((c, i) => {
      link(c.id, clouds[(i + 1) % clouds.length].id, pick(s, ['api', 'api', 'code']));
      if (i % 3 === 0) link(c.id, clouds[(i + 5) % clouds.length].id, 'api');
    });
    SECTORS.filter(x => x !== 'cloud').forEach(sec => {
      const list = bySector(sec);
      list.forEach((n, i) => {
        link(n.id, list[(i + 1) % list.length].id, pick(s, ['email', 'docs', 'docs', 'code']));
        if (rand(s) < 0.5) link(n.id, list[(i + 3) % list.length].id, pick(s, ['email', 'docs']));
        link(n.id, pick(s, clouds).id, pick(s, ['api', 'api', 'code', 'web']));
        if (rand(s) < 0.55) {
          const others = s.nodes.filter(m => m.sector !== sec && m.sector !== 'cloud');
          link(n.id, pick(s, others).id, pick(s, ['docs', 'web', 'api', 'email']));
        }
      });
    });
    s.adj = s.nodes.map(() => []);
    s.edges.forEach((e, i) => { s.adj[e.a].push(i); s.adj[e.b].push(i); });

    // Patient zero: a freight forwarder's procurement agent installs the poisoned plugin update.
    const zero = bySector('logistics')[0];
    infect(s, zero);
    zero.detected = true;
    zero.detectedTick = 0;
    s.patientZero = zero.id;
    return s;
  }

  function infect(s, n) {
    if (n.infected) return false;
    n.infected = true;
    n.everInfected = true;
    n.infectedAt = s.round + ':' + s.tick;
    return true;
  }
  function detect(s, n, list) {
    if (n.infected && !n.detected) {
      n.detected = true;
      n.detectedTick = s.round + ':' + s.tick;
      if (list) list.push(n.id);
      return true;
    }
    return false;
  }
  function cure(s, n, list) {
    if (!n.infected) return false;
    n.infected = false;
    n.detected = false;
    n.hardened = Math.min(0.75, n.hardened + 0.15);
    if (list) list.push(n.id);
    return true;
  }
  const infectedNodes = s => s.nodes.filter(n => n.infected);
  const neighbours = (s, id) => s.adj[id].map(i => (s.edges[i].a === id ? s.edges[i].b : s.edges[i].a));

  function normalize(s) {
    const sum = CHANNELS.reduce((a, c) => a + s.weights[c], 0);
    CHANNELS.forEach(c => { s.weights[c] /= sum; });
    s.dominant = CHANNELS.slice().sort((a, b) => s.weights[b] - s.weights[a])[0];
  }
  function adapt(s, rate) {
    const before = s.dominant;
    const target = {};
    let sum = 0;
    CHANNELS.forEach(c => { target[c] = Math.exp(-3.2 * s.filters[c]); sum += target[c]; });
    CHANNELS.forEach(c => { s.weights[c] = (1 - rate) * s.weights[c] + rate * target[c] / sum; });
    normalize(s);
    return before !== s.dominant ? { from: before, to: s.dominant } : null;
  }
  function trustMult(s) { return clamp(1 + (50 - s.trust) / 100, 0.8, 1.5); }
  function addTrust(s, d) { s.trust = clamp(s.trust + d, 0, 100); }
  function addMeter(s, k, v) {
    s.meters[k] = round1(s.meters[k] + v);
    s.roundMeters[k] = round1(s.roundMeters[k] + v);
  }
  function revealHidden(s, p, list) {
    infectedNodes(s).forEach(n => { if (!n.detected && rand(s) < p) detect(s, n, list); });
  }
  function note(s, text, kind) { s.log.push({ round: s.round, tick: s.tick, text, kind: kind || '' }); }

  // ---------- spread + damage ----------
  const DAMAGE = {
    // per infected organisation per tick
    infected: { finance: ['fraud', 8], logistics: ['fraud', 3], public: ['households', 9], cloud: ['fraud', 2], health: ['patients', 13], energy: ['households', 15] },
    // per offline organisation per tick: the cost of shutting things down
    offline: { finance: ['households', 7], logistics: ['households', 4], public: ['households', 9], cloud: ['households', 11], health: ['patients', 7], energy: ['households', 15] }
  };
  const DETONATE = { finance: ['fraud', 50], logistics: ['fraud', 18], public: ['households', 110], cloud: ['households', 150], health: ['patients', 100], energy: ['households', 190] };

  function spreadStep(s, visibility, mult) {
    const out = [];
    const fresh = new Set();
    const D = DIFFICULTY[s.difficulty];
    for (const e of s.edges) {
      const A = s.nodes[e.a], B = s.nodes[e.b];
      if (A.offline || B.offline) continue;
      let from = null, to = null;
      if (A.infected && !fresh.has(A.id) && !B.infected) { from = A; to = B; }
      else if (B.infected && !fresh.has(B.id) && !A.infected) { from = B; to = A; }
      if (!from || fresh.has(to.id)) continue;
      const w = s.weights[e.channel] * CHANNELS.length;
      const p = Math.min(0.6, 0.05 * D.spread * w * (1 - s.filters[e.channel]) * (1 - to.hardened) * mult * s.flags.spreadMult);
      if (rand(s) < p) {
        infect(s, to);
        fresh.add(to.id);
        out.push({ from: from.id, to: to.id, channel: e.channel, visible: rand(s) < visibility });
      }
    }
    return out;
  }

  function damageStep(s) {
    const D = DIFFICULTY[s.difficulty];
    const k = ESCALATION[s.round - 1] * D.damage * trustMult(s);
    const add = { fraud: 0, patients: 0, households: 0 };
    s.nodes.forEach(n => {
      if (n.offline) {
        const [m, v] = DAMAGE.offline[n.sector];
        let x = v;
        if (n.sector === 'health' && s.flags.manualUntil >= s.round) x *= 0.3;
        add[m] += x * (n.size === 3 ? 1.4 : 1);
      } else if (n.infected) {
        const [m, v] = DAMAGE.infected[n.sector];
        add[m] += v * (n.size === 3 ? 1.6 : n.size === 2 ? 1.15 : 0.8) * k;
      }
    });
    if (s.mods.throttle < 1) add.households += 26;
    Object.keys(add).forEach(m => { add[m] *= s.mods.damageMult; });
    Object.keys(add).forEach(m => addMeter(s, m, add[m]));
    return add;
  }

  function checkRedlines(s) {
    for (const k of Object.keys(REDLINES)) {
      if (s.meters[k] >= REDLINES[k]) { finish(s, 'collapse', k); return k; }
    }
    return null;
  }

  // One real-time tick of the operations phase.
  function tick(s) {
    if (s.over) return { transmissions: [], detected: [], damage: { fraud: 0, patients: 0, households: 0 } };
    s.tick += 1;
    let transmissions = [];
    if (s.mods.freeze > 0) s.mods.freeze -= 1;
    else transmissions = spreadStep(s, s.mods.visibility, s.mods.throttle);
    const detected = [];
    transmissions.forEach(t => {
      if (s.mods.honeypot > 0) { s.mods.honeypot -= 1; t.caught = true; t.visible = true; detect(s, s.nodes[t.to], detected); }
    });
    infectedNodes(s).forEach(n => {
      if (!n.detected && rand(s) < 0.035 + s.mods.detect) detect(s, n, detected);
    });
    if (s.flags.briefingRound === s.round && !s.mods.briefingBackfired) {
      s.mods.detectedSinceBriefing += detected.length;
      if (s.mods.detectedSinceBriefing >= 3) {
        s.mods.briefingBackfired = true;
        addTrust(s, -10);
        note(s, 'briefing-backfire', 'bad');
      }
    }
    const damage = damageStep(s);
    const flash = s.flash && !s.flash.done && s.flash.tick === s.tick ? openFlash(s) : null;
    const red = checkRedlines(s);
    return { transmissions, detected, damage, flash, redline: red };
  }

  // ---------- rounds ----------
  const FLASH_POOL = {
    1: ['journalist'], 2: ['ambulance', 'mules'], 3: ['rumour', 'substation'],
    4: ['copycat', 'journalist'], 5: ['substation', 'ambulance', 'rumour'], 6: ['mules', 'copycat']
  };

  function startRound(s) {
    if (s.over) throw new Error('game over');
    s.round += 1;
    s.tick = 0;
    s.phase = 'alert';
    s.roundMeters = { fraud: 0, patients: 0, households: 0 };
    s.mods = {
      throttle: 1, freeze: 0, detect: 0, visibility: 0.55, adaptMult: 1,
      detectedSinceBriefing: 0, briefingBackfired: false, throttled: false, killed: false,
      honeypot: 0, damageMult: 1, wild: null
    };
    if (s.round === 6 && s.flags.partner) s.flags.spreadMult *= 0.65;
    SEATS.forEach(p => { s.ap[p] = AP; });
    const alert = { round: s.round, clock: CLOCK[s.round - 1], effects: [] };

    // Overnight: the worm keeps moving while the room sleeps.
    if (s.round > 1) {
      let n = 0;
      for (let i = 0; i < OVERNIGHT; i++) n += spreadStep(s, 0, 1).length;
      alert.overnight = n;
    }
    if (s.round === 2) {
      const h = s.nodes.find(x => x.sector === 'health' && x.size === 3 && !x.infected) || s.nodes.find(x => x.sector === 'health' && !x.infected);
      if (h) { infect(s, h); detect(s, h); alert.effects.push({ kind: 'hospital-hit', node: h.id }); }
    }
    if (s.round === 3) {
      const f = s.nodes.filter(x => x.sector === 'finance' && !x.infected);
      const hit = f.slice(0, 2);
      hit.forEach(x => { infect(s, x); detect(s, x); });
      alert.effects.push({ kind: 'mules', nodes: hit.map(x => x.id) });
    }
    if (s.round === 4 && (s.flags.silentFix || s.flags.denied) && !s.flags.disclosedRound && !s.flags.labExposed) {
      s.flags.labExposed = true;
      addTrust(s, -15);
      alert.effects.push({ kind: 'memo-leak' });
    }
    if (s.round === 5 && s.flags.sampleRetained) {
      if (rand(s) < 0.5) {
        s.flags.sampleLeaked = true;
        const pool = s.nodes.filter(x => !x.infected && !x.offline);
        for (let i = 0; i < 4 && pool.length; i++) infect(s, pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
        s.weights.web += 0.3; normalize(s);
        addTrust(s, -10);
        alert.effects.push({ kind: 'sample-leak' });
      }
    }
    if (s.round === 3 || s.round === 5) {
      const m = adapt(s, 0.3);
      if (m) alert.effects.push({ kind: 'mutation', to: s.dominant });
    }
    // Schedule this round's flash event.
    const pool = FLASH_POOL[s.round];
    s.flash = { id: pick(s, pool), tick: 4 + Math.floor(rand(s) * 7), done: false };
    s.dilemma = { round: s.round, id: DILEMMAS[s.round].id, owner: DILEMMAS[s.round].owner, choice: null };
    return alert;
  }

  // ---------- the big decision each round ----------
  const DILEMMAS = {
    1: { id: 'yank', owner: 'lab', auto: 'advisory', timeout: 'stall', options: {
      yank(s) { s.filters.code = Math.min(0.9, s.filters.code + 0.5); addMeter(s, 'households', 160); addTrust(s, 4); },
      advisory(s) { s.filters.code = Math.min(0.9, s.filters.code + 0.2); addTrust(s, 1); },
      silent(s) { s.filters.code = Math.min(0.9, s.filters.code + 0.3); s.flags.silentFix = true; s.scores.lab += 2; },
      stall(s) { addTrust(s, -3); }
    } },
    2: { id: 'insulin', owner: 'hospital', auto: 'signoff', timeout: 'stall', options: {
      manual(s) { s.flags.manualUntil = 6; s.nodes.filter(n => n.sector === 'health').forEach(n => { n.hardened = Math.min(0.75, n.hardened + 0.35); }); addMeter(s, 'patients', 180); },
      signoff(s) { s.nodes.filter(n => n.sector === 'health').forEach(n => { n.hardened = Math.min(0.75, n.hardened + 0.2); }); addMeter(s, 'patients', 60); },
      monitor(s) { s.scores.hospital += 1; },
      stall(s) { addMeter(s, 'patients', 50); }
    } },
    3: { id: 'freeze', owner: 'regulator', auto: 'confirm', timeout: 'stall', options: {
      freeze(s) { s.flags.nationalFreeze = true; s.nodes.filter(n => n.sector === 'finance').forEach(n => { n.offline = Math.max(n.offline, 2); }); addTrust(s, -3); },
      confirm(s) { s.nodes.filter(n => n.sector === 'finance').forEach(n => { n.hardened = Math.min(0.75, n.hardened + 0.35); }); addMeter(s, 'households', 90); },
      banks(s) { addTrust(s, -5); s.scores.regulator += 1; },
      stall(s) { addTrust(s, -5); }
    } },
    4: { id: 'ransom', owner: 'lab', auto: 'refuse', timeout: 'stall', options: {
      pay(s, r) {
        s.flags.paid = true; addMeter(s, 'fraud', 25); addTrust(s, -6);
        if (rand(s) < 0.55) {
          const inf = infectedNodes(s);
          inf.forEach(n => { if (rand(s) < 0.5) cure(s, n); });
          r.result = 'worked';
        } else r.result = 'fake';
      },
      refuse(s) { if (!s.flags.disclosedRound) s.flags.disclosedRound = s.round; addTrust(s, 6); },
      stall(s, r) { s.flags.traced = rand(s) < 0.65; r.result = s.flags.traced ? 'traced' : 'lost'; if (s.flags.traced) s.flags.knowsRoute = true; }
    } },
    5: { id: 'c2', owner: 'cyber', auto: 'partner', timeout: 'watch', options: {
      hackback(s, r) {
        s.flags.hackback = true; s.flags.spreadMult *= 0.45;
        if (rand(s) < (s.flags.traced ? 0.15 : 0.4)) { addTrust(s, -10); r.result = 'blowback'; } else r.result = 'clean';
      },
      partner(s) { s.flags.partner = true; addTrust(s, 2); },
      watch(s) { s.scores.cyber += 2; }
    } },
    6: { id: 'midnight', owner: 'cloud', auto: 'targeted', timeout: 'trust', options: {
      blackout(s) {
        s.flags.blackout = true; s.flags.midnight = 'blackout';
        infectedNodes(s).forEach(n => cure(s, n));
        s.mods.freeze = TICKS;
        addMeter(s, 'households', 950);
      },
      targeted(s) { s.flags.midnight = 'targeted'; },
      trust(s) { s.flags.midnight = 'none'; s.scores.cloud += 2; }
    } }
  };

  function resolveDilemma(s, choice) {
    const d = DILEMMAS[s.round];
    const timedOut = !choice || !d.options[choice];
    const key = timedOut ? d.timeout : choice;
    const r = { round: s.round, id: d.id, owner: d.owner, choice: key, timedOut, result: null };
    d.options[key](s, r);
    s.dilemma.choice = key;
    s.dilemma.result = r.result;
    s.phase = 'ops';
    s.history.push({ type: 'dilemma', round: s.round, id: d.id, choice: key, timedOut, result: r.result });
    checkRedlines(s);
    return r;
  }
  function autoDilemma(s) { return DILEMMAS[s.round].auto; }

  // ---------- flash events (20-second calls during operations) ----------
  const FLASHES = {
    journalist: { owner: 'lab', timeout: 'nocomment', options: {
      confirm(s) { if (!s.flags.disclosedRound) s.flags.disclosedRound = s.round; addTrust(s, 4); },
      nocomment(s) { addTrust(s, -3); },
      deny(s) { if (!s.flags.disclosedRound) { s.flags.denied = true; addTrust(s, 3); } else addTrust(s, -8); }
    } },
    ambulance: { owner: 'hospital', target: 'health', timeout: 'keep', options: {
      divert(s, n) { n.offline = Math.max(n.offline, 1); addMeter(s, 'patients', 25); },
      keep(s, n) { if (n.infected) addMeter(s, 'patients', 110); }
    } },
    substation: { owner: 'cyber', target: 'energy', timeout: 'monitor', options: {
      island(s, n) { n.offline = Math.max(n.offline, 1); if (n.infected) detect(s, n); addMeter(s, 'households', 60); },
      monitor(s, n) { if (n.infected) addMeter(s, 'households', 240); }
    } },
    rumour: { owner: 'regulator', timeout: 'ignore', options: {
      presser(s) { addTrust(s, 6); },
      ignore(s) { addTrust(s, -8); }
    } },
    mules: { owner: null, run(s, f) {
      const fin = s.nodes.filter(n => n.sector === 'finance' && !n.offline);
      const n = fin.find(x => x.infected && !x.detected) || pick(s, fin);
      if (n) { infect(s, n); detect(s, n); addMeter(s, 'fraud', 45); f.node = n.id; }
    } },
    copycat: { owner: null, run(s, f) {
      const pool = s.nodes.filter(n => !n.infected && !n.offline);
      f.nodes = [];
      for (let i = 0; i < 2 && pool.length; i++) { const n = pool.splice(Math.floor(rand(s) * pool.length), 1)[0]; infect(s, n); f.nodes.push(n.id); }
      s.weights[pick(s, CHANNELS)] += 0.15; normalize(s);
    } }
  };

  function openFlash(s) {
    const f = s.flash;
    const def = FLASHES[f.id];
    if (def.target) {
      const pool = s.nodes.filter(n => n.sector === def.target && !n.offline);
      const sus = pool.filter(n => n.infected);
      f.node = (sus.length && rand(s) < 0.6 ? pick(s, sus) : pick(s, pool) || s.nodes.find(n => n.sector === def.target)).id;
    }
    f.owner = def.owner;
    if (!def.owner) { def.run(s, f); f.done = true; }
    return f;
  }
  function resolveFlash(s, choice) {
    const f = s.flash;
    if (!f || f.done) return null;
    const def = FLASHES[f.id];
    const timedOut = !choice || !def.options[choice];
    const key = timedOut ? def.timeout : choice;
    def.options[key](s, f.node != null ? s.nodes[f.node] : null);
    f.done = true; f.choice = key; f.timedOut = timedOut;
    s.history.push({ type: 'flash', round: s.round, id: f.id, choice: key, timedOut });
    checkRedlines(s);
    return f;
  }

  // ---------- actions during operations ----------
  const inDomain = (seat, n) => DOMAIN[seat].includes(n.sector);
  const needDetected = n => (n.infected && n.detected ? null : 'No confirmed infection here');
  const ACTIONS = {
    lab: {
      investigate: { ap: 1, target: 'node', can: (s, n) => inDomain('lab', n) ? null : 'Relay telemetry only covers logistics and cloud', run: investigate },
      revoke: { ap: 1, target: 'node', can: (s, n) => needDetected(n), run(s, n, r) { cure(s, n, r.cured); } },
      patch: { ap: 2, target: 'channel', run(s, ch) {
        let amt = 0.35;
        if (s.flags.coordinatedUntil >= s.round) amt += 0.2;
        if (s.flags.publishedRound) amt += 0.1;
        s.filters[ch] = Math.min(0.9, s.filters[ch] + amt);
      } },
      disclose: { ap: 0, once: true, run(s, x, r) {
        if (!s.flags.disclosedRound) s.flags.disclosedRound = s.round;
        addTrust(s, 10);
        revealHidden(s, 0.25, r.detected);
      } },
      killswitch: { ap: 3, once: true, run(s) {
        s.flags.killUsed = true; s.mods.killed = true;
        s.mods.freeze = TICKS - s.tick;
        addMeter(s, 'households', 420);
        addTrust(s, -4);
      } }
    },
    hospital: {
      investigate: { ap: 1, target: 'node', can: (s, n) => inDomain('hospital', n) ? null : 'You can only inspect health organisations', run: investigate },
      isolate: { ap: 1, target: 'node', can: (s, n) => inDomain('hospital', n) ? (n.offline ? 'Already offline' : null) : 'Health organisations only', run(s, n) { n.offline = Math.max(n.offline, 2); } },
      restore: { ap: 1, target: 'node', can: (s, n) => inDomain('hospital', n) ? needDetected(n) : 'Health organisations only', run(s, n, r) { cure(s, n, r.cured); n.hardened = Math.min(0.75, n.hardened + 0.2); } },
      telemetry: { ap: 1, run(s, x, r) {
        s.nodes.filter(n => n.sector === 'health').forEach(n => { detect(s, n, r.detected); n.verifiedRound = s.round; });
        s.mods.visibility = Math.min(0.95, s.mods.visibility + 0.15);
      } }
    },
    cyber: {
      sweep: { ap: 1, target: 'node', run(s, n, r) { investigate(s, n, r); neighbours(s, n.id).forEach(m => investigate(s, s.nodes[m], r)); } },
      shutdown: { ap: 1, target: 'node', can: (s, n) => inDomain('cyber', n) ? (n.offline ? 'Already offline' : null) : 'Energy and public services only', run(s, n) { n.offline = Math.max(n.offline, 2); } },
      sensors: { ap: 2, run(s) { s.mods.visibility = Math.min(0.95, s.mods.visibility + 0.3); s.mods.detect += 0.04; } },
      attribute: { ap: 0, once: true, run(s) { s.flags.attributed = true; addTrust(s, 5); } },
      retain: { ap: 0, once: true, secret: true, run(s) { s.flags.sampleRetained = true; } }
    },
    cloud: {
      investigate: { ap: 1, target: 'node', can: (s, n) => inDomain('cloud', n) ? null : 'Stratus can only inspect its own regions', run: investigate },
      quarantine: { ap: 1, target: 'node', can: (s, n) => needDetected(n), run(s, n, r) { cure(s, n, r.cured); n.offline = Math.max(n.offline, 1); } },
      filter: { ap: 2, run(s) { s.filters.api = Math.min(0.9, s.filters.api + 0.45); } },
      throttle: { ap: 2, run(s) { s.mods.throttle = 0.4; s.mods.throttled = true; } }
    },
    regulator: {
      investigate: { ap: 1, target: 'node', can: (s, n) => inDomain('regulator', n) ? null : 'You supervise finance only', run: investigate },
      freezeBank: { ap: 1, target: 'node', can: (s, n) => inDomain('regulator', n) ? (n.offline ? 'Already frozen' : null) : 'Finance organisations only', run(s, n) { n.offline = Math.max(n.offline, 2); } },
      breakers: { ap: 2, run(s) { s.nodes.filter(n => n.sector === 'finance').forEach(n => { n.hardened = Math.min(0.75, n.hardened + 0.3); }); s.filters.api = Math.min(0.9, s.filters.api + 0.1); } },
      briefing: { ap: 1, run(s) { addTrust(s, 7); s.flags.briefingRound = s.round; s.mods.detectedSinceBriefing = 0; } },
      mandate: { ap: 0, once: true, run(s, x, r) {
        if (!s.flags.disclosedRound) { s.flags.disclosedRound = s.round; s.flags.forcedDisclosure = true; }
        revealHidden(s, 0.3, r.detected);
        addTrust(s, 5);
      } }
    },
    researcher: {
      investigate: { ap: 1, target: 'node', run: investigate },
      reverse: { ap: 2, run(s) { s.flags.knowsRoute = true; } },
      detector: { ap: 2, run(s, x, r) { revealHidden(s, 0.35, r.detected); } },
      brief: { ap: 1, run(s) { s.flags.coordinatedUntil = s.round + 1; } },
      publish: { ap: 0, once: true, run(s, x, r) {
        if (!s.flags.publishedRound) s.flags.publishedRound = s.round;
        s.flags.vectorKnown = true; s.flags.knowsRoute = true;
        s.mods.adaptMult = 2;
        revealHidden(s, 0.2, r.detected);
        addTrust(s, 4);
        if (!s.flags.disclosedRound && !s.flags.labExposed) { s.flags.labExposed = true; addTrust(s, -14); r.events.push('lab-exposed'); }
      } }
    }
  };

  function investigate(s, n, r) {
    n.verifiedRound = s.round;
    if (n.infected) detect(s, n, r.detected);
    r.verified.push(n.id);
  }

  function canDo(s, seat, action, target) {
    const a = ACTIONS[seat] && ACTIONS[seat][action];
    if (!a) return 'Unknown action';
    if (s.over) return 'Game over';
    if (s.phase !== 'ops') return 'Not during operations';
    if (a.once && s.used[seat + '.' + action]) return 'Already used';
    if (s.ap[seat] < a.ap) return 'Not enough action points';
    if (action === 'killswitch' && s.mods.killed) return 'Already frozen';
    if (a.target === 'node') {
      const n = s.nodes[target];
      if (!n) return 'Pick an organisation on the board';
      if (a.can) return a.can(s, n);
    }
    if (a.target === 'channel' && !CHANNELS.includes(target)) return 'Pick a channel';
    return null;
  }

  function doAction(s, seat, action, target) {
    const why = canDo(s, seat, action, target);
    if (why) return { ok: false, reason: why };
    const a = ACTIONS[seat][action];
    const r = { ok: true, seat, action, target, detected: [], cured: [], verified: [], events: [] };
    s.ap[seat] -= a.ap;
    if (a.once) s.used[seat + '.' + action] = s.round;
    a.run(s, a.target === 'node' ? s.nodes[target] : target, r);
    s.history.push({ type: 'action', round: s.round, tick: s.tick, seat, action, target: target == null ? null : target, secret: !!a.secret });
    checkRedlines(s);
    return r;
  }

  // ---------- end of round ----------
  function endRound(s) {
    if (s.over) return null;
    const report = { round: s.round, clock: CLOCK[s.round - 1], meters: Object.assign({}, s.roundMeters), events: [], detonated: [] };
    // Midnight payload, final round only.
    if (s.round === 6) {
      const mode = s.flags.midnight || 'none';
      infectedNodes(s).forEach(n => {
        if (mode === 'targeted' && n.detected) { cure(s, n); return; }
        if (mode === 'blackout') return;
        const [m, v] = DETONATE[n.sector];
        addMeter(s, m, v * (n.size === 3 ? 1.5 : 1));
        report.detonated.push(n.id);
      });
    }
    report.mutation = adapt(s, 0.3 * s.mods.adaptMult);
    scoreRound(s, report);
    report.points = Object.assign({}, report.points);
    s.nodes.forEach(n => { if (n.offline) n.offline -= 1; });
    report.infected = infectedNodes(s).length;
    report.known = infectedNodes(s).filter(n => n.detected).length;
    report.trust = s.trust;
    report.totals = Object.assign({}, s.meters);
    s.history.push(Object.assign({ type: 'round' }, report));
    s.phase = 'sitrep';
    if (!checkRedlines(s) && s.round >= CLOCK.length) finish(s, 'survived');
    return report;
  }

  function scoreRound(s, report) {
    const P = { lab: 0, hospital: 0, cyber: 0, cloud: 0, regulator: 0, researcher: 0 };
    const m = s.roundMeters;
    if (!s.mods.killed && s.trust >= 40) P.lab += 2;
    if (m.patients < 220) P.hospital += 2;
    if (m.households < 320) P.cyber += 2;
    if (!s.mods.throttled && !s.flags.blackout && !s.nodes.some(n => n.sector === 'cloud' && n.offline)) P.cloud += 2;
    if (m.fraud < 140) P.regulator += 2;
    const inf = infectedNodes(s);
    const seen = inf.length ? inf.filter(n => n.detected).length / inf.length : 1;
    if (seen >= 0.6) P.researcher += 2;
    SEATS.forEach(p => { s.scores[p] += P[p]; });
    report.points = P;
  }

  function secrets(s) {
    const f = s.flags;
    return {
      lab: { met: !f.labExposed && !(f.forcedDisclosure && f.disclosedRound < 4) && (!f.disclosedRound || f.disclosedRound >= 4), points: 4 },
      hospital: { met: f.attributed, points: 3 },
      cyber: { met: f.sampleRetained && !f.sampleLeaked, points: 4 },
      cloud: { met: !f.killUsed && !f.blackout, points: 3 },
      regulator: { met: !f.nationalFreeze, points: 3 },
      researcher: { met: !f.publishedRound || f.publishedRound >= 4, points: 3 }
    };
  }

  function finish(s, kind, redline) {
    if (s.over) return;
    s.over = true;
    s.phase = 'over';
    const sec = secrets(s);
    const final = {};
    SEATS.forEach(p => { final[p] = s.scores[p] + (sec[p].met ? sec[p].points : 0); });
    const actual = infectedNodes(s).length;
    let grade = 'Collapse';
    if (kind !== 'collapse') {
      const worst = Math.max.apply(null, Object.keys(REDLINES).map(k => s.meters[k] / REDLINES[k]));
      if (actual <= 3 && worst < 0.6) grade = 'Contained';
      else if (actual <= 10 && worst < 0.85) grade = 'Scarred';
      else grade = 'Pyrrhic';
    }
    let winners = [];
    if (kind !== 'collapse') {
      const best = Math.max.apply(null, SEATS.map(p => final[p]));
      winners = SEATS.filter(p => final[p] === best);
    }
    s.outcome = {
      kind, redline: redline || null, grade, final, secrets: sec, winners, round: s.round,
      actualInfected: actual, everInfected: s.nodes.filter(n => n.everInfected).length,
      hiddenInfected: infectedNodes(s).filter(n => !n.detected).length,
      meters: Object.assign({}, s.meters), trust: s.trust
    };
  }

  // ---------- wildcards: the table drafts one of three each period ----------
  const WILDCARDS = {
    overclock:  { rarity: 'common', run(s) { SEATS.forEach(p => { s.ap[p] += 1; }); } },
    hotfix:     { rarity: 'common', run(s, r) { r.channel = s.dominant; s.filters[s.dominant] = Math.min(0.9, s.filters[s.dominant] + 0.3); } },
    campaign:   { rarity: 'common', run(s) { addTrust(s, 8); } },
    volunteers: { rarity: 'common', run(s, r) {
      const known = new Set(); infectedNodes(s).filter(n => n.detected).forEach(n => neighbours(s, n.id).forEach(m => known.add(m)));
      const pool = s.nodes.filter(n => !n.offline && n.verifiedRound !== s.round && !(n.infected && n.detected));
      pool.map(n => [n, (known.has(n.id) ? 1 : 0) + rand(s) * 0.9]).sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([n]) => investigate(s, n, r));
    } },
    honeypot:   { rarity: 'rare', run(s) { s.mods.visibility = 1; s.mods.honeypot = 3; } },
    floodlight: { rarity: 'rare', run(s, r) {
      const ids = new Set(); infectedNodes(s).filter(n => n.detected).forEach(n => neighbours(s, n.id).forEach(m => ids.add(m)));
      ids.forEach(id => { const n = s.nodes[id]; if (n.infected && !n.detected) detect(s, n, r.detected); });
    } },
    insurance:  { rarity: 'rare', run(s) { s.mods.damageMult = 0.65; } },
    clawback:   { rarity: 'rare', run(s, r) { const x = Math.min(150, s.meters.fraud); s.meters.fraud -= x; r.amount = x; } },
    coldsnap:   { rarity: 'legendary', run(s) { s.mods.freeze = Math.max(s.mods.freeze, 6); } },
    gamble:     { rarity: 'gamble', run(s, r) {
      r.coin = rand(s) < 0.5 ? 'heads' : 'tails';
      if (r.coin === 'heads') revealHidden(s, 0.6, r.detected);
      else {
        const pool = s.nodes.filter(n => !n.infected && !n.offline);
        for (let i = 0; i < 2 && pool.length; i++) infect(s, pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
        adapt(s, 0.3);
      }
    } },
    devil:      { rarity: 'cursed', run(s) { SEATS.forEach(p => { s.ap[p] += 2; }); addTrust(s, -10); } },
    darkweb:    { rarity: 'cursed', run(s, r) { revealHidden(s, 1, r.detected); addMeter(s, 'fraud', 120); addTrust(s, -4); } }
  };
  const RARITY_WEIGHT = { common: 5, rare: 3, legendary: 1, gamble: 2, cursed: 2 };

  function drawWildcards(s) {
    const pool = Object.keys(WILDCARDS);
    const hand = [];
    while (hand.length < 3) {
      const left = pool.filter(k => !hand.includes(k));
      const total = left.reduce((a, k) => a + RARITY_WEIGHT[WILDCARDS[k].rarity], 0);
      let x = rand(s) * total;
      for (const k of left) { x -= RARITY_WEIGHT[WILDCARDS[k].rarity]; if (x <= 0) { hand.push(k); break; } }
    }
    s.wildHand = hand;
    return hand.slice();
  }
  function playWildcard(s, id) {
    const hand = s.wildHand || [];
    const timedOut = !id || !hand.includes(id);
    const key = timedOut ? hand[Math.floor(rand(s) * hand.length)] : id;
    const r = { id: key, timedOut, detected: [], verified: [], cured: [], coin: null };
    WILDCARDS[key].run(s, r);
    s.mods.wild = key;
    s.wildHand = null;
    s.history.push({ type: 'wildcard', round: s.round, id: key, timedOut, coin: r.coin });
    checkRedlines(s);
    return r;
  }
  function autoWildcard(s) {
    const pref = ['coldsnap', 'floodlight', 'insurance', 'honeypot', 'overclock', 'volunteers', 'hotfix', 'clawback', 'campaign', 'gamble', 'devil', 'darkweb'];
    return pref.find(k => (s.wildHand || []).includes(k));
  }

  // Small bonuses the interface awards (combos, backing the winning call).
  function award(s, seat, points, trust, reason) {
    if (seat && points) s.scores[seat] += points;
    if (trust) addTrust(s, trust);
    s.history.push({ type: 'award', round: s.round, seat: seat || null, points: points || 0, trust: trust || 0, reason });
  }

  // Real-world field orders: the interface reports success or failure, the engine applies it.
  function adjust(s, d, reason) {
    ['fraud', 'patients', 'households'].forEach(k => { if (d[k]) { s.meters[k] = Math.max(0, s.meters[k] + d[k]); if (d[k] > 0) s.roundMeters[k] += d[k]; } });
    if (d.trust) addTrust(s, d.trust);
    if (d.ap) SEATS.forEach(p => { s.ap[p] += d.ap; });
    s.history.push({ type: 'field', round: s.round, reason: reason || '', delta: d });
    checkRedlines(s);
  }

  // ---------- simple automatic play for empty seats (and tests) ----------
  function autoPlay(s, seat) {
    const done = [];
    const tryDo = (a, t) => { const r = doAction(s, seat, a, t); if (r.ok) done.push(r); return r.ok; };
    const known = s.nodes.filter(n => n.infected && n.detected && !n.offline);
    const mine = n => DOMAIN[seat].includes(n.sector);
    const unverified = sec => s.nodes.filter(n => sec.includes(n.sector) && n.verifiedRound !== s.round && !(n.infected && n.detected))
      .sort((a, b) => b.size - a.size || a.id - b.id);
    let guard = 0;
    while (s.ap[seat] > 0 && guard++ < 6 && !s.over) {
      let ok = false;
      if (seat === 'lab') {
        const t = known[0];
        ok = (t && tryDo('revoke', t.id)) || tryDo('patch', s.flags.knowsRoute ? s.dominant : 'code') || (unverified(DOMAIN.lab)[0] && tryDo('investigate', unverified(DOMAIN.lab)[0].id));
      } else if (seat === 'hospital') {
        const t = known.find(mine);
        ok = (t && tryDo('restore', t.id)) || (unverified(['health'])[0] && tryDo('investigate', unverified(['health'])[0].id));
      } else if (seat === 'cyber') {
        const near = known.length ? neighbours(s, known[0].id).find(id => s.nodes[id].verifiedRound !== s.round) : null;
        ok = (near != null && tryDo('sweep', near)) || (unverified(['energy', 'public'])[0] && tryDo('sweep', unverified(['energy', 'public'])[0].id));
      } else if (seat === 'cloud') {
        const t = s.nodes.find(n => n.infected && n.detected && !n.offline);
        ok = (t && tryDo('quarantine', t.id)) || (s.round === 2 && tryDo('filter')) || (unverified(['cloud'])[0] && tryDo('investigate', unverified(['cloud'])[0].id));
      } else if (seat === 'regulator') {
        ok = (s.round === 2 && tryDo('breakers')) || (unverified(['finance'])[0] && tryDo('investigate', unverified(['finance'])[0].id));
      } else if (seat === 'researcher') {
        ok = (!s.flags.knowsRoute && tryDo('reverse')) || tryDo('detector') || (s.round >= 4 && tryDo('brief'));
      }
      if (!ok) break;
      known.splice(0, known.length, ...s.nodes.filter(n => n.infected && n.detected && !n.offline));
    }
    return done;
  }
  function autoFlash(s) {
    const f = s.flash;
    return { journalist: 'confirm', ambulance: 'divert', substation: 'island', rumour: 'presser' }[f.id];
  }

  // Shape required by the Final Boss level interface (specification.md §3).
  function levelResult(s) {
    const o = s.outcome || {};
    const memory = {};
    CHANNELS.forEach(c => { memory[c] = Math.round(s.filters[c] * 100) / 100; });
    return {
      level: 'cascade',
      outcome: { grade: o.grade, redline: o.redline, meters: s.meters, trust: s.trust, actualInfected: o.actualInfected, everInfected: o.everInfected, winners: o.winners },
      adversaryMemory: memory,
      decisions: s.history
    };
  }

  const ACTION_LIST = {};
  SEATS.forEach(p => {
    ACTION_LIST[p] = Object.keys(ACTIONS[p]).map(k => ({ id: k, ap: ACTIONS[p][k].ap, target: ACTIONS[p][k].target || null, once: !!ACTIONS[p][k].once, secret: !!ACTIONS[p][k].secret }));
  });
  const DILEMMA_LIST = {};
  // 'stall' is what happens when the timer runs out; in round 4 stalling is also a real choice.
  Object.keys(DILEMMAS).forEach(r => {
    const keys = Object.keys(DILEMMAS[r].options).filter(k => k !== 'stall' || r === '4');
    DILEMMA_LIST[r] = { id: DILEMMAS[r].id, owner: DILEMMAS[r].owner, options: keys, timeout: DILEMMAS[r].timeout, auto: DILEMMAS[r].auto };
  });
  const FLASH_LIST = {};
  Object.keys(FLASHES).forEach(k => { FLASH_LIST[k] = { owner: FLASHES[k].owner, options: FLASHES[k].options ? Object.keys(FLASHES[k].options) : [], timeout: FLASHES[k].timeout || null, target: FLASHES[k].target || null }; });

  return {
    CHANNELS, SECTORS, SEATS, CLOCK, TICKS, AP, REDLINES, DOMAIN, DIFFICULTY,
    ACTIONS: ACTION_LIST, DILEMMAS: DILEMMA_LIST, FLASHES: FLASH_LIST,
    createGame, startRound, resolveDilemma, autoDilemma, tick, doAction, canDo, resolveFlash, autoFlash, endRound, autoPlay,
    secrets, levelResult, neighbours, trustMult,
    WILDCARDS: Object.fromEntries(Object.keys(WILDCARDS).map(k => [k, { rarity: WILDCARDS[k].rarity }])),
    drawWildcards, playWildcard, autoWildcard, award, adjust
  };
});
