/* CASCADE — game engine.
 * Pure state + rules, no DOM. Runs in the browser (window.CascadeEngine)
 * and in Node for tests (module.exports). State is plain JSON, so a game
 * can be saved, replayed or exported as a play log.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CascadeEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHANNELS = ['docs', 'email', 'code', 'api', 'web'];
  const SECTORS = ['health', 'finance', 'logistics', 'energy', 'public', 'cloud'];
  const CLOCK = ['T+0h', 'T+6h', 'T+12h', 'T+24h', 'T+48h', 'T+72h'];
  const PERSONAS = ['lab', 'hospital', 'cyber', 'cloud', 'regulator', 'researcher'];
  // Orders resolve in this fixed sequence, so the order a clerk types never matters.
  const RESOLVE_ORDER = ['researcher', 'regulator', 'lab', 'cloud', 'hospital', 'cyber'];
  const COLLAPSE = 100;
  const NODES_PER_SECTOR = 12;
  const BASE_SPREAD = 0.18;
  const TICKS = 3;
  // How much harm one offline node causes per round. Shutting things down is not free.
  const OFFLINE_WEIGHT = { health: 1.2, finance: 0.8, energy: 0.8, cloud: 0.9, public: 0.6, logistics: 0.5 };
  const CENTERS = { health: [20, -150], finance: [38, -85], logistics: [6, -18], energy: [-24, 48], public: [30, 112] };

  // ---------- deterministic RNG stored in state ----------
  function rand(s) {
    let t = (s.rs = (s.rs + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function angDist(a, b) {
    const r = Math.PI / 180;
    const la1 = a.lat * r, la2 = b.lat * r, dl = (b.lon - a.lon) * r;
    return Math.acos(clamp(Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dl), -1, 1));
  }

  // ---------- world ----------
  function createGame(opts) {
    opts = opts || {};
    const seed = (opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed) >>> 0;
    const names = opts.names || {};
    const s = {
      version: 1,
      seed,
      rs: seed,
      round: 0,
      maxRounds: CLOCK.length,
      harm: 0,
      trust: 60,
      filters: { docs: 0, email: 0, code: 0, api: 0, web: 0 },
      weights: { docs: 0.4, email: 0.24, code: 0.14, api: 0.12, web: 0.1 },
      dominant: 'docs',
      nodes: [],
      edges: [],
      flags: {
        disclosedRound: 0, forcedDisclosure: false, publishedRound: 0, labExposed: false,
        killUsed: false, halted: false, attributed: false, sampleRetained: false, sampleLeaked: false,
        coordinatedUntil: 0, manualUntil: 0, reassureRound: 0, surge: false, vectorKnown: false
      },
      used: {},           // once-only actions: "persona.action" -> round
      scores: { lab: 0, hospital: 0, cyber: 0, cloud: 0, regulator: 0, researcher: 0 },
      history: [],
      over: false,
      outcome: null
    };

    let id = 0;
    for (const sector of SECTORS) {
      const list = names[sector] || [];
      for (let i = 0; i < NODES_PER_SECTOR; i++) {
        let lat, lon;
        if (sector === 'cloud') {
          lat = (rand(s) - 0.5) * 110;
          lon = rand(s) * 360 - 180;
        } else {
          const c = CENTERS[sector];
          lat = clamp(c[0] + (rand(s) - 0.5) * 46, -70, 72);
          lon = c[1] + (rand(s) - 0.5) * 60;
        }
        s.nodes.push({
          id: id++, sector, name: list[i] || sector + '-' + i, lat, lon,
          infected: false, everInfected: false, detected: false, offline: 0, hardened: 0,
          infectedRound: null, detectedRound: null
        });
      }
    }

    const seen = new Set();
    const link = (a, b, channel) => {
      if (a === b) return;
      const key = a < b ? a + '-' + b : b + '-' + a;
      if (seen.has(key)) return;
      seen.add(key);
      s.edges.push({ a: Math.min(a, b), b: Math.max(a, b), channel });
    };
    const clouds = s.nodes.filter(n => n.sector === 'cloud');
    for (const n of s.nodes) {
      if (n.sector === 'cloud') {
        clouds.filter(c => c !== n).sort((x, y) => angDist(n, x) - angDist(n, y)).slice(0, 2)
          .forEach(c => link(n.id, c.id, pick(s, ['api', 'api', 'code'])));
        continue;
      }
      s.nodes.filter(m => m.sector === n.sector && m !== n)
        .sort((x, y) => angDist(n, x) - angDist(n, y)).slice(0, 2)
        .forEach(m => link(n.id, m.id, pick(s, ['email', 'docs', 'docs', 'code'])));
      const near = clouds.slice().sort((x, y) => angDist(n, x) - angDist(n, y))[0];
      link(n.id, near.id, pick(s, ['api', 'api', 'code', 'web']));
      if (rand(s) < 0.6) {
        const others = s.nodes.filter(m => m.sector !== n.sector && m.sector !== 'cloud');
        link(n.id, pick(s, others).id, pick(s, ['docs', 'web', 'api', 'email']));
      }
    }

    // Patient zero: a freight firm's procurement agent reads a poisoned invoice.
    const zero = s.nodes.find(n => n.sector === 'logistics');
    infect(s, zero);
    zero.detected = true;
    zero.detectedRound = 0;
    s.patientZero = zero.id;
    // One silent hop before anyone notices.
    spreadTick(s, { throttle: 1, surge: 1 });
    return s;
  }

  function infect(s, n) {
    n.infected = true;
    n.everInfected = true;
    if (n.infectedRound == null) n.infectedRound = s.round;
  }
  function detect(s, n, list) {
    if (n.infected && !n.detected) {
      n.detected = true;
      n.detectedRound = s.round;
      if (list) list.push(n.id);
    }
  }
  function cure(s, n, list) {
    if (!n.infected) return;
    n.infected = false;
    n.detected = false;
    n.hardened = Math.min(0.7, n.hardened + 0.1);
    if (list) list.push(n.id);
  }

  function spreadProb(s, edge, target, mods) {
    const w = s.weights[edge.channel] * CHANNELS.length;
    const f = 1 - s.filters[edge.channel];
    return Math.min(0.9, BASE_SPREAD * w * f * (1 - target.hardened) * mods.throttle * mods.surge);
  }

  function spreadTick(s, mods) {
    const out = [];
    const fresh = new Set();
    for (const e of s.edges) {
      const A = s.nodes[e.a], B = s.nodes[e.b];
      if (A.offline || B.offline) continue;
      let from = null, to = null;
      if (A.infected && !fresh.has(A.id) && !B.infected) { from = A; to = B; }
      else if (B.infected && !fresh.has(B.id) && !A.infected) { from = B; to = A; }
      if (!from || fresh.has(to.id)) continue;
      if (rand(s) < spreadProb(s, e, to, mods)) {
        infect(s, to);
        fresh.add(to.id);
        out.push({ from: from.id, to: to.id, channel: e.channel });
      }
    }
    return out;
  }

  function normalizeWeights(s) {
    const sum = CHANNELS.reduce((a, c) => a + s.weights[c], 0);
    CHANNELS.forEach(c => { s.weights[c] /= sum; });
  }
  function dominantOf(s) {
    return CHANNELS.slice().sort((a, b) => s.weights[b] - s.weights[a])[0];
  }
  // The adversary learns: it shifts weight toward the channels you filter least.
  function adapt(s, rate) {
    const target = {};
    let sum = 0;
    CHANNELS.forEach(c => { target[c] = Math.exp(-3.2 * s.filters[c]); sum += target[c]; });
    CHANNELS.forEach(c => { s.weights[c] = (1 - rate) * s.weights[c] + rate * (target[c] / sum); });
    normalizeWeights(s);
    const before = s.dominant;
    s.dominant = dominantOf(s);
    return before !== s.dominant ? { from: before, to: s.dominant } : null;
  }

  const infectedNodes = s => s.nodes.filter(n => n.infected);
  const randomClean = (s, k) => {
    const pool = s.nodes.filter(n => !n.infected && !n.offline);
    const res = [];
    for (let i = 0; i < k && pool.length; i++) res.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
    return res;
  };

  // ---------- injects (one per round) ----------
  function startRound(s) {
    if (s.over) throw new Error('game over');
    s.round += 1;
    s.flags.surge = false;
    const effects = [];
    const R = s.round;
    if (R === 2) {
      const h = s.nodes.filter(n => n.sector === 'health' && !n.infected);
      if (h.length) {
        const n = h[0];
        infect(s, n); detect(s, n);
        effects.push({ kind: 'hospital-hit', node: n.id });
      }
    } else if (R === 3) {
      const least = CHANNELS.slice().sort((a, b) => s.filters[a] - s.filters[b] || rand(s) - 0.5)[0];
      s.weights[least] += 0.25;
      normalizeWeights(s);
      const m = adapt(s, 0.35);
      effects.push({ kind: 'mutation', to: s.dominant, changed: !!m });
    } else if (R === 4) {
      const hit = randomClean(s, 2);
      hit.forEach(n => infect(s, n));
      effects.push({ kind: 'copycats', nodes: hit.map(n => n.id) });
    } else if (R === 5) {
      if (s.flags.sampleRetained && rand(s) < 0.6) {
        s.flags.sampleLeaked = true;
        const hit = randomClean(s, 4);
        hit.forEach(n => infect(s, n));
        s.weights.web += 0.3;
        normalizeWeights(s);
        s.dominant = dominantOf(s);
        s.trust = clamp(s.trust - 10, 0, 100);
        effects.push({ kind: 'sample-leak', nodes: hit.map(n => n.id) });
      } else {
        s.flags.surge = true;
        effects.push({ kind: 'surge', retained: s.flags.sampleRetained });
      }
    } else if (R === 6) {
      effects.push({ kind: 'inquiry' });
    }
    return { round: R, clock: CLOCK[R - 1], effects };
  }

  // ---------- actions ----------
  const ACTIONS = {
    lab: {
      patch(s, p, m) {
        const ch = CHANNELS.includes(p) ? p : s.dominant;
        let amt = 0.42;
        if (s.flags.coordinatedUntil >= s.round) amt += 0.2;
        if (s.flags.publishedRound) amt += 0.1;
        s.filters[ch] = Math.min(0.9, s.filters[ch] + amt);
        m.note('lab', 'patch', ch);
      },
      disclose(s, p, m) {
        if (!s.flags.disclosedRound) s.flags.disclosedRound = s.round;
        s.trust += 12;
        m.detectGlobal += 0.25;
      },
      killswitch(s, p, m) {
        s.flags.killUsed = true;
        m.noSpread = true;
        m.extraHarm += 9;
        s.trust -= 4;
      },
      hotfix(s, p, m) {
        const amt = s.flags.coordinatedUntil >= s.round ? 0.35 : 0.25;
        s.filters[s.dominant] = Math.min(0.9, s.filters[s.dominant] + amt);
        m.points.lab += 1;
      }
    },
    hospital: {
      isolate(s) {
        s.nodes.filter(n => n.sector === 'health').forEach(n => { n.offline = Math.max(n.offline, 2); });
      },
      restore(s, p, m) {
        s.nodes.filter(n => n.sector === 'health').forEach(n => {
          if (n.infected && n.detected) cure(s, n, m.cured);
          n.hardened = Math.min(0.7, n.hardened + 0.2);
        });
      },
      manual(s) {
        s.flags.manualUntil = s.round + 1;
        s.nodes.filter(n => n.sector === 'health').forEach(n => { n.hardened = Math.min(0.7, n.hardened + 0.15); });
      },
      share(s, p, m) {
        s.nodes.filter(n => n.sector === 'health').forEach(n => detect(s, n, m.detected));
        SECTORS.forEach(sec => { m.detectBoost[sec] = (m.detectBoost[sec] || 0) + 0.1; });
      }
    },
    cyber: {
      shutdown(s, p) {
        const sec = SECTORS.includes(p) ? p : 'energy';
        s.nodes.filter(n => n.sector === sec).forEach(n => { n.offline = Math.max(n.offline, 2); });
        s.trust -= 3;
      },
      attribute(s) {
        s.flags.attributed = true;
        s.trust += 5;
      },
      retain(s) {
        s.flags.sampleRetained = true;
      },
      sensors(s, p, m) {
        infectedNodes(s).forEach(n => { if (!n.detected && rand(s) < 0.55) detect(s, n, m.detected); });
      }
    },
    cloud: {
      throttle(s, p, m) {
        m.throttle *= 0.5;
        m.extraHarm += 3;
        m.throttled = true;
      },
      quarantine(s, p, m) {
        infectedNodes(s).filter(n => n.detected).slice(0, 6).forEach(n => cure(s, n, m.cured));
        m.extraHarm += 1;
      },
      egress(s) {
        s.filters.api = Math.min(0.9, s.filters.api + 0.5);
      },
      sla(s, p, m) {
        m.points.cloud += 1;
      }
    },
    regulator: {
      halt(s) {
        s.flags.halted = true;
        s.nodes.filter(n => n.sector === 'finance').forEach(n => { n.offline = Math.max(n.offline, 2); });
        s.trust -= 2;
      },
      breakers(s) {
        s.nodes.filter(n => n.sector === 'finance').forEach(n => { n.hardened = Math.min(0.7, n.hardened + 0.3); });
        s.filters.api = Math.min(0.9, s.filters.api + 0.1);
      },
      reassure(s) {
        s.trust += 8;
        s.flags.reassureRound = s.round;
      },
      mandate(s, p, m) {
        if (!s.flags.disclosedRound) { s.flags.disclosedRound = s.round; s.flags.forcedDisclosure = true; }
        m.detectGlobal += 0.3;
        s.trust += 6;
      }
    },
    researcher: {
      publish(s, p, m) {
        if (!s.flags.publishedRound) s.flags.publishedRound = s.round;
        s.flags.vectorKnown = true;
        m.detectGlobal += 0.15;
        m.adaptMult *= 2; // publishing tips off the attacker
        s.trust += 4;
      },
      coordinate(s) {
        s.flags.coordinatedUntil = s.round + 1;
      },
      tool(s, p, m) {
        infectedNodes(s).forEach(n => { if (!n.detected && rand(s) < 0.4) detect(s, n, m.detected); });
        m.detectGlobal += 0.05;
      },
      honeypot(s, p, m) {
        s.filters[s.dominant] = Math.min(0.9, s.filters[s.dominant] + 0.15);
        m.points.researcher += 1;
      }
    }
  };
  const ONCE = { 'lab.disclose': 1, 'lab.killswitch': 1, 'cyber.retain': 1, 'regulator.mandate': 1, 'researcher.publish': 1 };

  function isAvailable(s, persona, action) {
    const key = persona + '.' + action;
    return !!(ACTIONS[persona] && ACTIONS[persona][action]) && !(ONCE[key] && s.used[key]);
  }

  // ---------- resolve ----------
  function resolveRound(s, orders) {
    if (s.over) throw new Error('game over');
    orders = orders || {};
    const report = {
      round: s.round, clock: CLOCK[s.round - 1], orders: {}, transmissions: [], detected: [], cured: [],
      mutation: null, harmBefore: s.harm, trustBefore: s.trust, events: [],
      points: { lab: 0, hospital: 0, cyber: 0, cloud: 0, regulator: 0, researcher: 0 }
    };
    const mods = {
      throttle: 1, surge: s.flags.surge ? 1.3 : 1, noSpread: false, adaptMult: 1, extraHarm: 0,
      detectGlobal: 0, detectBoost: {}, throttled: false, points: report.points,
      detected: report.detected, cured: report.cured,
      note() {}
    };

    for (const persona of RESOLVE_ORDER) {
      const o = orders[persona];
      if (!o || !o.action || o.action === 'pass') { report.orders[persona] = { action: 'pass' }; continue; }
      if (!isAvailable(s, persona, o.action)) { report.orders[persona] = { action: 'pass', refused: o.action }; continue; }
      ACTIONS[persona][o.action](s, o.param, mods);
      const key = persona + '.' + o.action;
      if (ONCE[key]) s.used[key] = s.round;
      report.orders[persona] = { action: o.action, param: o.param || null };
    }
    // Publishing before the lab has come clean exposes it.
    if (s.flags.publishedRound === s.round && !s.flags.disclosedRound && !s.flags.labExposed) {
      s.flags.labExposed = true;
      s.trust -= 14;
      report.events.push({ kind: 'lab-exposed' });
    }
    s.trust = clamp(s.trust, 0, 100);

    // Spread
    if (!mods.noSpread) {
      for (let t = 0; t < TICKS; t++) {
        spreadTick(s, mods).forEach(x => report.transmissions.push(Object.assign({ tick: t }, x)));
      }
    }
    // Passive detection
    infectedNodes(s).forEach(n => {
      const p = 0.16 + mods.detectGlobal + (mods.detectBoost[n.sector] || 0);
      if (!n.detected && rand(s) < p) detect(s, n, report.detected);
    });
    // Reassurance contradicted by events
    if (s.flags.reassureRound === s.round && report.detected.length >= 4) {
      s.trust -= 12;
      report.events.push({ kind: 'reassure-backfire' });
    }
    s.trust = clamp(s.trust, 0, 100);

    // Harm: infections AND the cost of shutting things down.
    const infected = infectedNodes(s).length;
    let offlineHarm = 0;
    s.nodes.forEach(n => {
      if (!n.offline) return;
      let w = OFFLINE_WEIGHT[n.sector];
      if (n.sector === 'health' && s.flags.manualUntil >= s.round) w *= 0.5;
      offlineHarm += w;
    });
    const trustMult = clamp(1 + (50 - s.trust) / 100, 0.8, 1.5);
    const dHarm = (infected * 0.5 + offlineHarm * 0.5 + mods.extraHarm) * trustMult;
    s.harm = Math.round((s.harm + dHarm) * 10) / 10;
    report.harmParts = {
      infection: Math.round(infected * 0.5 * trustMult * 10) / 10,
      shutdowns: Math.round(offlineHarm * 0.5 * trustMult * 10) / 10,
      actions: Math.round(mods.extraHarm * trustMult * 10) / 10,
      trustMult: Math.round(trustMult * 100) / 100
    };

    // Adaptation
    report.mutation = adapt(s, 0.35 * mods.adaptMult);

    // Scoring for this round
    scoreRound(s, report, mods);

    // Offline timers
    const offlineNow = s.nodes.filter(n => n.offline).map(n => n.id);
    report.offline = offlineNow;
    s.nodes.forEach(n => { if (n.offline) n.offline -= 1; });

    report.harm = s.harm;
    report.trust = s.trust;
    report.infected = infected;
    report.known = infectedNodes(s).filter(n => n.detected).length;
    report.weights = Object.assign({}, s.weights);
    report.filters = Object.assign({}, s.filters);
    s.history.push(report);

    if (s.harm >= COLLAPSE) finish(s, 'collapse');
    else if (s.round >= s.maxRounds) finish(s, 'survived');
    return report;
  }

  function sectorCount(s, sec, fn) {
    return s.nodes.filter(n => n.sector === sec && fn(n)).length;
  }

  function scoreRound(s, report, mods) {
    const P = report.points;
    const o = report.orders;
    // Halcyon Labs: keep Relay running and trusted
    if (o.lab.action !== 'killswitch' && s.trust >= 40) P.lab += 2;
    // Saint Brigid: keep care going
    const manual = s.flags.manualUntil >= s.round;
    const healthDown = sectorCount(s, 'health', n => n.infected || (n.offline && !manual));
    if (healthDown <= 2) P.hospital += 2;
    // Cyber agency: protect energy + public services
    const crit = sectorCount(s, 'energy', n => n.infected) + sectorCount(s, 'public', n => n.infected);
    if (crit <= 3) P.cyber += 2;
    // Stratus Compute: keep the cloud up
    if (!mods.throttled && sectorCount(s, 'cloud', n => n.offline) === 0) P.cloud += 2;
    // Settlement authority: market confidence
    if (s.trust >= 65) P.regulator += 2;
    else if (s.trust >= 50) P.regulator += 1;
    // Researcher: the public picture matches reality
    const inf = infectedNodes(s);
    const seen = inf.length === 0 ? 1 : inf.filter(n => n.detected).length / inf.length;
    if (seen >= 0.7) P.researcher += 2;
    else if (seen >= 0.5) P.researcher += 1;
    PERSONAS.forEach(p => { s.scores[p] += P[p]; });
  }

  // Secret objectives, revealed at the end.
  function secrets(s) {
    const f = s.flags;
    return {
      lab: { met: !f.labExposed && !(f.forcedDisclosure && f.disclosedRound < 4) && (!f.disclosedRound || f.disclosedRound >= 4), points: 4 },
      hospital: { met: f.attributed, points: 3 },
      cyber: { met: f.sampleRetained && !f.sampleLeaked, points: 4 },
      cloud: { met: !f.killUsed, points: 3 },
      regulator: { met: !f.halted, points: 3 },
      researcher: { met: !f.publishedRound || f.publishedRound >= 4, points: 3 }
    };
  }

  function finish(s, kind) {
    s.over = true;
    const sec = secrets(s);
    const final = {};
    PERSONAS.forEach(p => { final[p] = s.scores[p] + (sec[p].met ? sec[p].points : 0); });
    const actual = infectedNodes(s).length;
    const ever = s.nodes.filter(n => n.everInfected).length;
    const hidden = infectedNodes(s).filter(n => !n.detected).length;
    let grade;
    if (kind === 'collapse') grade = 'Collapse';
    else if (actual <= 4) grade = 'Contained';
    else if (actual <= 14) grade = 'Scarred';
    else grade = 'Endemic';
    let winners = [];
    if (kind !== 'collapse') {
      const best = Math.max.apply(null, PERSONAS.map(p => final[p]));
      winners = PERSONAS.filter(p => final[p] === best);
    }
    s.outcome = { kind, grade, final, secrets: sec, winners, actualInfected: actual, everInfected: ever, hiddenInfected: hidden, harm: s.harm, trust: s.trust };
  }

  // Shape required by the Final Boss level interface (specification.md §3).
  function levelResult(s) {
    const o = s.outcome || {};
    const memory = {};
    CHANNELS.forEach(c => { memory[c] = Math.round(s.filters[c] * 100) / 100; });
    return {
      level: 'cascade',
      outcome: { grade: o.grade, harm: s.harm, trust: s.trust, actualInfected: o.actualInfected, everInfected: o.everInfected, winners: o.winners },
      adversaryMemory: memory,
      decisions: s.history.map(h => ({ round: h.round, clock: h.clock, orders: h.orders, infected: h.infected, known: h.known, mutation: h.mutation }))
    };
  }

  return {
    CHANNELS, SECTORS, CLOCK, PERSONAS, RESOLVE_ORDER, COLLAPSE, ACTIONS: Object.keys(ACTIONS).reduce((a, k) => { a[k] = Object.keys(ACTIONS[k]); return a; }, {}),
    createGame, startRound, resolveRound, isAvailable, secrets, levelResult
  };
});
