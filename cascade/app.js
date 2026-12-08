/* CASCADE v3 — play by touch: cards, votes, wildcards, swipes and real-world field orders. */
(function () {
  'use strict';

  const E = window.CascadeEngine;
  const D = window.CASCADE_DATA;
  const U = window.CASCADE_UI;
  const P = window.CascadePortraits;
  const A = window.CascadeAudio;
  const ico = U.icon;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const params = new URLSearchParams(location.search);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = params.get('fast') ? Number(params.get('fast')) || 0.1 : 1;
  const seats = D.personas;
  const byId = {};
  seats.forEach(p => { byId[p.id] = p; });
  const sectorInfo = D.sectors;
  const sectorColors = {};
  Object.keys(sectorInfo).forEach(k => { sectorColors[k] = sectorInfo[k].color; });
  const METERS = ['fraud', 'patients', 'households'];
  const GICON = { fraud: 'coin', patients: 'heart', households: 'home' };

  const TIMES = {
    drill:    { decide: 90, ops: 240, flash: 30, wild: 25, field: 60, label: 'Drill', desc: 'Gentler worm, longer clocks. Best for a first game.' },
    standard: { decide: 60, ops: 180, flash: 20, wild: 15, field: 45, label: 'Standard', desc: 'The intended game. Expect to lose a few times.' },
    crisis:   { decide: 40, ops: 120, flash: 15, wild: 10, field: 35, label: 'Crisis', desc: 'Faster, nastier, shorter clocks. For tables that have won.' }
  };
  const T = () => TIMES[ui.difficulty];

  let S = null;
  const ui = {
    seat: 'lab', humans: { lab: true, hospital: true, cyber: true, cloud: true, regulator: true, researcher: true },
    difficulty: 'standard', tutorial: true, fieldOrders: true, phase: 'title', paused: false, truth: false,
    timers: new Set(), opsTimer: null, flashTimer: null, afterFlash: null,
    series: {}, cured: new Set(), wire: [], crawl: [], roundLog: [], peek: null,
    armed: null, armList: [], armIdx: -1, combo: { n: 0, until: 0 }, test: {}, fields: []
  };
  const faces = {};
  const face = p => faces[p.id] || (faces[p.id] = P.portrait(p.portrait, p.accent, { label: 'Illustrated portrait of ' + p.name + ' (fictional)' }));
  const fmt = (k, v) => D.redlines[k].fmt(v);
  const nodeName = id => S.nodes[id].name;
  const slow = x => x * Math.max(SPEED, 0.3);
  const later = (fn, ms) => setTimeout(fn, slow(ms));
  const humanList = () => seats.filter(p => ui.humans[p.id]);
  // Real people at the table. Each player takes one seat; several players can share a seat as a team.
  const MAX_PLAYERS = 12;
  function loadPlayers() {
    try {
      const saved = JSON.parse(localStorage.getItem('cascade-players') || 'null');
      if (Array.isArray(saved) && saved.length && saved.every(x => x && typeof x.name === 'string' && byId[x.seat])) return saved.slice(0, MAX_PLAYERS);
    } catch (e) { /* storage unavailable */ }
    return seats.map((p, i) => ({ name: 'Player ' + (i + 1), seat: p.id }));
  }
  ui.players = loadPlayers();
  function syncHumans() { seats.forEach(p => { ui.humans[p.id] = ui.players.some(x => x.seat === p.id); }); }
  syncHumans();
  const seatPlayers = id => ui.players.filter(x => x.seat === id).map(x => x.name);
  const pn = p => seatPlayers(p.id).join(' & ');
  const who = p => (pn(p) ? `${pn(p)} (${p.first})` : p.first);
  const whoShort = p => seatPlayers(p.id)[0] || p.first;
  const feedWho = p => (pn(p) ? who(p) : `Computer (${p.first})`);
  const sharePlayer = (a, b) => seatPlayers(a.id).some(n => seatPlayers(b.id).includes(n));

  // ---------- title globe ----------
  const globe = window.CascadeGlobe.create($('#bg'), {
    sectorColors, sectorLabels: Object.fromEntries(Object.keys(sectorInfo).map(k => [k, sectorInfo[k].label])), reducedMotion: reduced
  });
  (function demoGlobe() {
    let s = 77;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const nodes = [], edges = [];
    Object.keys(sectorInfo).forEach((sec, si) => {
      for (let i = 0; i < 12; i++) nodes.push({ id: nodes.length, sector: sec, name: D.orgNames[sec][i], lat: (rnd() - 0.5) * 120, lon: si * 60 - 170 + (rnd() - 0.5) * 50 });
    });
    nodes.forEach(n => { for (let k = 0; k < 2; k++) { const b = Math.floor(rnd() * nodes.length); if (b !== n.id) edges.push({ a: n.id, b, channel: 'api' }); } });
    const inf = new Set(nodes.filter(() => rnd() < 0.3).map(n => n.id));
    globe.setWorld(nodes, edges);
    globe.setView(id => ({ status: inf.has(id) ? 'infected' : 'clean', label: inf.has(id) ? 'infected' : 'clean' }));
    globe.setLayout({ x: 0.5, y: 0.5, r: 0.42 });
    globe.resize();
  })();

  // ---------- board ----------
  const board = window.CascadeBoard.create($('#board'), {
    sectors: sectorInfo, reducedMotion: reduced,
    onSelect: (id, fromUser) => onBoardSelect(id, fromUser)
  });
  board.setView(nodeView);
  board.setStats(sec => {
    if (!S) return '';
    const list = S.nodes.filter(n => n.sector === sec);
    const known = list.filter(n => n.infected && n.detected).length;
    const off = list.filter(n => n.offline).length;
    const hidden = ui.truth ? list.filter(n => n.infected && !n.detected).length : 0;
    return `${known ? known + ' infected' : 'no known infections'}${hidden ? ' · ' + hidden + ' never found' : ''}${off ? ' · ' + off + ' offline' : ''}`;
  });
  function nodeView(id) {
    if (!S) return { status: 'unknown' };
    const n = S.nodes[id];
    let status = 'unknown', label = 'unchecked';
    if (n.offline) { status = 'offline'; label = n.infected && (n.detected || ui.truth) ? 'offline · infected' : 'offline'; }
    else if (n.infected && n.detected) { status = 'infected'; label = 'confirmed infected'; }
    else if (n.infected && ui.truth) { status = 'hidden'; label = 'infected · never found'; }
    else if (ui.cured.has(id)) { status = 'cured'; label = 'cleaned this period'; }
    else if (n.verifiedRound === S.round) { status = 'clean'; label = 'checked clean (for now)'; }
    return { status, label, infected: n.infected && (n.detected || ui.truth), mark: ui.truth && id === S.patientZero };
  }

  // ---------- timers ----------
  class Timer {
    constructor(sec, o) {
      this.total = sec * 1000 * SPEED; this.left = this.total; this.o = o || {};
      this.last = performance.now(); this.done = false; this.hold = false;
      this.id = setInterval(() => this.step(), 50);
      ui.timers.add(this);
      if (this.o.show !== false) showTimer(this);
    }
    step() {
      const now = performance.now();
      const dt = now - this.last;
      this.last = now;
      if (this.done || this.hold || ui.paused) return;
      const before = this.secondsLeft();
      this.left = Math.max(0, this.left - dt);
      if (this.o.frame) this.o.frame(dt, this);
      if (this.done) return;
      const after = this.secondsLeft();
      if (after !== before && this.o.second) this.o.second(after, this);
      if (this.o.clock) paintClock(this.o.clock, this);
      if (this.o.show !== false) showTimer(this);
      if (this.left <= 0) { this.stop(); if (this.o.end) this.o.end(); }
    }
    secondsLeft() { return Math.ceil(this.left / 1000 / SPEED); }
    frac() { return this.left / this.total; }
    stop() { this.done = true; clearInterval(this.id); ui.timers.delete(this); }
  }
  function paintClock(sel, t) {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const sec = t.secondsLeft();
    el.style.setProperty('--p', t.frac().toFixed(3));
    el.querySelector('span').textContent = sec;
    el.classList.toggle('warn', sec <= Math.max(5, t.total / 1000 / SPEED * 0.4) && sec > 5);
    el.classList.toggle('crit', sec <= 5);
  }
  function showTimer(t) {
    const sec = t.secondsLeft();
    $('#timer-text').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    $('#timer-label').textContent = t.o.label || '';
    $('#timer-ring').style.strokeDashoffset = (119.4 * (1 - t.frac())).toFixed(1);
    $('#timer').classList.toggle('warn', sec <= 30 && sec > 10);
    $('#timer').classList.toggle('crit', sec <= 10);
    $('#timer').classList.toggle('paused', ui.paused);
  }
  function clearTimerDisplay(label) {
    $('#timer-text').textContent = '--:--';
    $('#timer-label').textContent = label || '';
    $('#timer-ring').style.strokeDashoffset = 0;
    $('#timer').classList.remove('warn', 'crit');
  }
  function stopAllTimers() { Array.from(ui.timers).forEach(t => t.stop()); }
  function setPaused(p) {
    ui.paused = p;
    $('#btn-pause').setAttribute('aria-pressed', String(p));
    $('#btn-pause').textContent = p ? '▶' : '⏸';
    $('#timer').classList.toggle('paused', p);
    if (p) toast('Paused', 'Every clock is stopped. Press P to resume.', '');
    renderHand();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui.phase !== 'title' && !ui.paused && S && !S.over) setPaused(true); });

  // ---------- small helpers ----------
  const overlay = $('#overlay');
  function open(html, cls) {
    overlay.className = 'overlay open' + (cls ? ' ' + cls : '');
    overlay.innerHTML = html;
    overlay.scrollTop = 0;
    const f = overlay.querySelector('[autofocus]') || overlay.querySelector('h1, h2');
    if (f) { if (!/BUTTON|INPUT/.test(f.tagName) && !f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
  }
  function close() { overlay.className = 'overlay'; overlay.innerHTML = ''; }
  function say(t) { $('#live').textContent = t; }
  function toast(title, text, kind, ms) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
    $('#toasts').prepend(el);
    while ($('#toasts').children.length > 3) $('#toasts').lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms || 3500);
  }
  function wire(text, kind, icon) {
    const clock = S ? E.CLOCK[Math.max(0, S.round - 1)] : '';
    ui.wire.push({ clock, text, kind: kind || '' });
    ui.roundLog.push({ text, kind: kind || '' });
    const li = document.createElement('li');
    li.className = kind || '';
    li.innerHTML = `<span class="fi">${ico(icon || (kind === 'bad' ? 'bio' : kind === 'good' ? 'check' : 'pulse'))}</span><span><small>${esc(clock)}</small>${esc(text)}</span>`;
    const ol = $('#wire');
    ol.prepend(li);
    while (ol.children.length > 50) ol.lastChild.remove();
  }
  function crawl(text) {
    ui.crawl.unshift(text);
    ui.crawl = ui.crawl.slice(0, 6);
    $('#crawl').textContent = ui.crawl.join('   ◆   ');
  }
  function alarmFx(kind) {
    if (reduced) return;
    document.body.classList.remove('alarm', 'shake');
    void document.body.offsetWidth;
    document.body.classList.add('alarm');
    if (kind === 'shake') document.body.classList.add('shake');
    setTimeout(() => document.body.classList.remove('alarm', 'shake'), 3600);
  }
  function hint(label, html) { $('#hint').innerHTML = label ? `<b>${esc(label)}</b><span>${html}</span>` : ''; }
  function setPhase(p) {
    ui.phase = p;
    const order = ['alert', 'decision', 'wild', 'ops', 'sitrep'];
    const idx = order.indexOf(p === 'flash' || p === 'field' ? (p === 'field' ? 'wild' : 'ops') : p);
    $$('#phases li').forEach((li, i) => { li.classList.toggle('on', i === idx); li.classList.toggle('done', idx > -1 && i < idx); });
    if (S) $('#period').innerHTML = `${E.CLOCK[S.round - 1] || ''} <small>Period ${S.round} of 6 · ${T().label}</small>`;
    const hb = $('#hint');
    hb.classList.remove('fade');
    if (p === 'ops') { hint('Your move', 'Drag a card onto a glowing dot. Find hidden infections (?), clean the pink ones, protect the red lines.'); void hb.offsetWidth; hb.classList.add('fade'); }
    else hint('', '');
  }
  function center(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function floatNote(x, y, text, color) {
    const el = document.createElement('div');
    el.className = 'floatnote'; el.textContent = text; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || 'var(--gold)';
    $('#fly').appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
  function flyChip(from, toEl, text, color) {
    if (!toEl) return;
    const el = document.createElement('div');
    el.className = 'flychip'; el.textContent = text; el.style.color = color;
    el.style.transform = `translate(${from[0]}px, ${from[1]}px) translate(-50%, -50%)`;
    $('#fly').appendChild(el);
    const to = center(toEl);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = `translate(${to[0]}px, ${to[1]}px) translate(-50%, -50%) scale(.6)`; el.style.opacity = '0'; }));
    setTimeout(() => { el.remove(); toEl.classList.remove('bump'); void toEl.offsetWidth; toEl.classList.add('bump'); }, reduced ? 50 : 950);
  }
  const snap = () => ({ fraud: S.meters.fraud, patients: S.meters.patients, households: S.meters.households, trust: S.trust });
  // Fly the change in each meter from a point on screen into its gauge.
  function flyDeltas(before, from) {
    const after = snap();
    METERS.forEach(k => {
      const d = after[k] - before[k];
      if (Math.abs(d) >= 0.5) flyChip(from, $(`.gauge[data-k="${k}"]`), `${d > 0 ? '+' : '−'}${fmt(k, Math.abs(d))}`, d > 0 ? '#ff8db5' : '#7dffb0');
    });
    const dt = Math.round(after.trust - before.trust);
    if (dt) flyChip(from, $('.trust-orb'), `${dt > 0 ? '+' : ''}${dt} trust`, dt > 0 ? '#7dffb0' : '#ff8db5');
    setTimeout(renderHud, reduced ? 60 : 960);
  }
  function chip(c) {
    if (c[0] === 'risk') return `<span class="chip risk">${ico('dice')} ${esc(c[1])}</span>`;
    const info = U.chipInfo[c[0]];
    const good = c[1] !== info.bad;
    return `<span class="chip ${good ? 'good' : 'bad'}" title="${esc(info.label)} ${c[1] === '+' ? 'up' : 'down'}">${ico(info.icon)}${(c[1] === '+' ? '▲' : '▼').repeat(c[2] || 1)}<span class="sr-only">${esc(info.label)} ${c[1] === '+' ? 'up' : 'down'}</span></span>`;
  }
  // "Continue" buttons that press themselves when their bar fills.
  function autoButton(btn, sec, fn) {
    const bar = document.createElement('i');
    btn.classList.add('autobtn'); btn.appendChild(bar);
    const t = new Timer(sec, { show: false, frame: (dt, tm) => { bar.style.width = ((1 - tm.frac()) * 100) + '%'; }, end: () => { if (btn.isConnected) fn(); } });
    btn.onclick = () => { t.stop(); fn(); };
    return t;
  }

  // ---------- HUD ----------
  const ARC = 'M17.4 62.6 A32 32 0 1 1 62.6 62.6';
  function buildHud() {
    $('#gauges').innerHTML = METERS.map(k => `<div class="gauge" data-k="${k}">
      <div class="g-dial"><svg viewBox="0 0 80 80" aria-hidden="true"><path class="g-track" d="${ARC}" pathLength="100"/><path class="g-fill" d="${ARC}" pathLength="100" style="stroke-dashoffset:100"/></svg><span class="g-ico">${ico(GICON[k])}</span></div>
      <div><div class="g-val" role="meter" aria-valuemin="0" aria-valuemax="${E.REDLINES[k]}" aria-label="${esc(D.redlines[k].label)}">0</div><div class="g-lab">${esc(D.redlines[k].label)}</div><div class="g-line">red line ${fmt(k, E.REDLINES[k])}</div></div>
      <span class="g-delta"></span></div>`).join('');
    $('#trustp').innerHTML = `<div class="trust-orb"><div class="orb">60</div><div><b>Public trust</b><small>×1.00 damage</small></div></div>`;
  }
  function renderHud() {
    if (!S) return;
    let danger = false;
    METERS.forEach(k => {
      const el = $(`.gauge[data-k="${k}"]`);
      if (!el) return;
      const v = S.meters[k], lim = E.REDLINES[k], pct = Math.min(1, v / lim);
      el.querySelector('.g-fill').style.strokeDashoffset = (100 - pct * 100).toFixed(1);
      el.style.setProperty('--gc', pct < 0.5 ? '#7dffb0' : pct < 0.75 ? '#ffb347' : '#ff3d7f');
      el.classList.toggle('hot', pct >= 0.75);
      if (pct >= 0.75) danger = true;
      const val = el.querySelector('.g-val');
      val.textContent = fmt(k, v); val.setAttribute('aria-valuenow', Math.round(v));
      const d = ui.lastDelta && ui.lastDelta[k];
      const dl = el.querySelector('.g-delta');
      dl.textContent = d > 0.05 ? '+' + fmt(k, d) : '';
      dl.classList.toggle('on', d > 0.05 && ui.phase === 'ops');
    });
    document.body.classList.toggle('danger', danger && !S.over && ui.phase !== 'title');
    const orb = $('.trust-orb');
    if (orb) {
      const t = S.trust, m = E.trustMult(S);
      orb.querySelector('.orb').textContent = Math.round(t);
      orb.style.setProperty('--tc', t >= 60 ? '#5ee7ff' : t >= 40 ? '#ffd166' : '#ff3d7f');
      orb.style.setProperty('--tg', (t / 100).toFixed(2));
      const sm = orb.querySelector('small');
      sm.textContent = `damage ×${m.toFixed(2)}`;
      sm.className = m > 1.001 ? 'bad' : m < 0.999 ? 'good' : '';
    }
    const known = S.flags.vectorKnown || ui.truth;
    $('#routes').innerHTML = `<h3>Routes ${known ? '' : '· worm hidden'}</h3>` + E.CHANNELS.map(c => {
      const w = Math.round(S.weights[c] * 100), f = Math.round(S.filters[c] * 100);
      return `<div class="lane" title="${esc(D.channels[c].desc)}"><i class="sw" style="background:${board.CHANNEL_COLORS[c]}"></i><span class="bar" role="img" aria-label="${esc(D.channels[c].label)}: defences ${f}%${known ? ', worm uses ' + w + '%' : ''}"><i style="width:${f}%"></i>${known ? `<i class="w" style="width:${w}%"></i>` : ''}</span><span>${f}%</span></div>`;
    }).join('') + `<p class="lane-note"><span style="color:var(--cyan)">━</span> defences${known ? ' · <span style="color:var(--pink)">━</span> worm' : ''}</p>`;
  }
  function pulseOrb() { const o = $('.trust-orb'); if (!o) return; o.classList.remove('pulse'); void o.offsetWidth; o.classList.add('pulse'); }

  // ---------- dock: seats, hand ----------
  function setHTML(el, html) { if (el.__html === html) return false; el.__html = html; el.innerHTML = html; return true; }
  function renderSeats() {
    setHTML($('#seats'), seats.map(p => {
      const ap = S ? S.ap[p.id] : E.AP;
      return `<button type="button" class="seatb${ui.seat === p.id ? ' on' : ''}${ap ? '' : ' out'}" data-seat="${p.id}" style="--accent:${p.accent}" aria-pressed="${ui.seat === p.id}" aria-label="${esc(p.name)}${pn(p) ? ', played by ' + esc(pn(p)) : ', computer'}, ${ap} action points (key ${p.key})">
        <span class="k">${p.key}</span><span class="gems">${Array.from({ length: Math.max(3, ap) }, (_, i) => `<i class="${i < ap ? '' : 'used'}"></i>`).join('')}</span>
        <span class="av">${face(p)}</span><span class="nm" title="${esc(who(p))}">${esc(whoShort(p))}${seatPlayers(p.id).length > 1 ? ` +${seatPlayers(p.id).length - 1}` : ""}</span><span class="pts">${S ? S.scores[p.id] : 0}★</span>${ui.humans[p.id] ? '' : '<span class="auto">AUTO</span>'}</button>`;
    }).join(''));
  }
  function onTap(root, sel, fn) {
    let down = null;
    root.addEventListener('pointerdown', e => { const b = e.target.closest(sel); down = b && e.button <= 0 ? { x: e.clientX, y: e.clientY } : null; });
    root.addEventListener('pointerup', e => { const b = e.target.closest(sel); if (!b || !down || b.disabled) return; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return; down = null; fn(b, e); });
    root.addEventListener('click', e => { if (e.detail !== 0) return; const b = e.target.closest(sel); if (b && !b.disabled) fn(b, e); });
  }
  onTap($('#seats'), '.seatb', b => setSeat(b.dataset.seat));
  function setSeat(id) {
    if (!byId[id]) return;
    if (ui.seat !== id) disarm();
    ui.seat = id;
    A.click();
    const dom = E.DOMAIN[id];
    board.setHighlight(dom.length === E.SECTORS.length ? null : dom);
    renderSeats(); renderHand();
  }
  const actDef = (seat, act) => E.ACTIONS[seat].find(a => a.id === act);
  function cardWhy(seat, a) {
    if (ui.phase !== 'ops' && ui.phase !== 'flash') return 'Operations only';
    if (ui.paused) return 'Paused';
    if (ui.phase === 'flash') return 'Flash call';
    if (a.once && S.used[seat + '.' + a.id]) return 'Used';
    if (S.ap[seat] < a.ap) return 'No points';
    if (a.id === 'killswitch' && S.mods.killed) return 'Frozen';
    if (a.target === 'node' && !cardTargets(seat, a.id).size) return 'No targets';
    return null;
  }
  function cardTargets(seat, act) {
    const set = new Set();
    S.nodes.forEach(n => { if (!E.canDo(S, seat, act, n.id)) set.add(n.id); });
    return set;
  }
  function renderHand() {
    const hand = $('#hand'), end = $('#dock-end');
    if (!S) { setHTML(hand, ''); setHTML(end, ''); return; }
    const p = byId[ui.seat];
    const ap = S.ap[p.id];
    const head = `<div class="hand-head"><span class="gems" aria-label="${ap} action points">${Array.from({ length: Math.max(3, ap) }, (_, i) => `<i class="${i < ap ? '' : 'used'}"></i>`).join('')}</span><b>${esc(p.first)}</b>${pn(p) ? `<small class="pl">${esc(pn(p))}</small>` : ''}<small>${esc(p.domain.split('.')[0])}</small></div>`;
    if (!ui.humans[p.id]) {
      setHTML(hand, head + `<p class="hand-head" style="max-width:260px"><small>${esc(p.first)} is played by the computer. Auto seats act twice each period.</small></p>`);
    } else {
      const acts = E.ACTIONS[p.id].filter(a => !a.secret);
      setHTML(hand, head + acts.map((a, i) => {
        const c = U.cards[p.id][a.id];
        const why = cardWhy(p.id, a);
        const n = acts.length, tilt = (i - (n - 1) / 2) * 3;
        const armed = ui.armed && ui.armed.seat === p.id && ui.armed.act === a.id;
        return `<button type="button" class="card k-${c.kind}${why ? ' off' : ''}${armed ? ' armed' : ''}" data-act="${a.id}" style="--i:${i};--tilt:${tilt}deg" aria-label="${i + 1}: ${esc(c.name)}, ${a.ap ? a.ap + ' action points' : 'free'}. ${esc(c.line)}${why ? '. Unavailable: ' + esc(why) : ''}" ${why ? 'aria-disabled="true"' : ''}>
          <span class="c-cost${a.ap ? '' : ' free'}">${a.ap || 'FREE'}</span>${a.once ? '<span class="c-once">ONCE</span>' : ''}
          <span class="c-art">${ico(c.icon)}</span><span class="c-name">${esc(c.name)}</span><span class="c-line">${esc(c.line)}</span>
          ${why ? `<span class="why">${esc(why)}</span>` : ''}<span class="c-tag">${a.target === 'node' ? 'drag onto a dot' : a.target === 'channel' ? 'drag · pick a route' : 'drag onto board'}</span></button>`;
      }).join(''));
    }
    setHTML(end, (ui.humans[p.id] ? `<button type="button" class="secretb" id="secretb">${ico('lock')} ${esc(whoShort(p))}: ${esc(p.first)}\u2019s secret</button>` : '') +
      (ui.phase === 'ops' ? `<button type="button" id="endnow">${ico('zap')} Done: skip to end of period</button>` : ''));
  }
  $('#hand').addEventListener('pointerdown', e => { const b = e.target.closest('.card'); if (b) onCardDown(e, b); });
  $('#hand').addEventListener('click', e => { const b = e.target.closest('.card'); if (b && e.detail === 0) armCard(b.dataset.act); });
  onTap($('#dock-end'), 'button', b => { if (b.id === 'secretb') openPeek(ui.seat); else if (b.id === 'endnow') endOpsEarly(); });

  // ---------- card play: drag, click-to-arm, keyboard ----------
  function overStage(e) { const r = $('#stage').getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  function onCardDown(e, btn) {
    if (e.button > 0) return;
    const act = btn.dataset.act, seat = ui.seat;
    const a = actDef(seat, act);
    const why = cardWhy(seat, a);
    if (why) { toast('Not now', why, 'bad', 1800); A.bad(); return; }
    e.preventDefault();
    const st = { x: e.clientX, y: e.clientY, drag: false };
    const pid = e.pointerId;
    const move = ev => {
      if (ev.pointerId !== pid) return;
      if (!st.drag && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) > 8) {
        st.drag = true; disarm(); ui.dragging = true;
        st.ghost = btn.cloneNode(true); st.ghost.classList.add('ghost'); st.ghost.classList.remove('armed');
        document.body.appendChild(st.ghost);
        st.targets = a.target === 'node' ? cardTargets(seat, act) : null;
        board.setTargets(st.targets);
        A.click();
      }
      if (!st.drag) return;
      st.ghost.style.left = (ev.clientX - 59) + 'px'; st.ghost.style.top = (ev.clientY - 73) + 'px';
      st.over = overStage(ev);
      let id = null;
      if (st.targets && st.over) { id = board.nodeAt(ev.clientX, ev.clientY); if (id != null && !st.targets.has(id)) id = null; board.setDropHover(id); }
      st.hoverId = id;
      st.ghost.classList.toggle('over', st.targets ? id != null : st.over);
    };
    const up = ev => {
      if (ev.pointerId !== pid) return;
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ui.dragging = false;
      if (!st.drag) { if (ev.type === 'pointerup') armCard(act); return; }
      st.ghost.remove(); board.setTargets(null);
      if (ev.type === 'pointercancel' || !S || ui.phase !== 'ops') { renderHand(); return; }
      if (a.target === 'node') {
        if (st.hoverId != null) play(seat, act, st.hoverId);
        else if (st.over) { const n = board.nodeAt(ev.clientX, ev.clientY); toast('Can\u2019t play there', n != null ? E.canDo(S, seat, act, n) || 'Not a valid target' : 'Drop it on a glowing dot', 'bad', 2200); A.bad(); }
      } else if (st.over) {
        if (a.target === 'channel') openWheel(seat, act, ev.clientX, ev.clientY);
        else play(seat, act);
      }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function armCard(act) {
    const seat = ui.seat, a = actDef(seat, act);
    const why = cardWhy(seat, a);
    if (why) { toast('Not now', why, 'bad', 1800); A.bad(); return; }
    const c = U.cards[seat][act];
    if (a.target === 'channel') { const [x, y] = center($('#stage')); openWheel(seat, act, x, y); return; }
    if (a.target !== 'node') {
      if (ui.armed && ui.armed.act === act) { disarm(); play(seat, act); return; }
      ui.armed = { seat, act };
      showBanner(`Play ${esc(c.name)}? Tap the card again or press Enter.`, true);
      renderHand();
      return;
    }
    const set = cardTargets(seat, act);
    ui.armed = { seat, act, set };
    ui.armList = Array.from(set).sort((x, y) => (S.nodes[x].sector > S.nodes[y].sector ? 1 : -1) || x - y);
    ui.armIdx = -1;
    board.setTargets(set);
    showBanner(`${esc(c.name)}: click a glowing dot · arrow keys + Enter · Esc cancels`, false);
    renderHand();
  }
  function showBanner(html, withPlay) {
    const b = $('#banner');
    b.hidden = false;
    b.innerHTML = `<span>${html}</span>${withPlay ? '<button type="button" class="primary" id="bn-play">Play</button>' : ''}<button type="button" id="bn-x">Cancel</button>`;
    if ($('#bn-play')) $('#bn-play').onclick = () => { const a = ui.armed; disarm(); if (a) play(a.seat, a.act); };
    $('#bn-x').onclick = disarm;
  }
  function disarm() {
    if (!ui.armed && $('#banner').hidden) return;
    ui.armed = null; board.setTargets(null); $('#banner').hidden = true;
    if (S) renderHand();
  }
  function onBoardSelect(id, fromUser) {
    if (!ui.armed || !ui.armed.set || !fromUser || id == null) return;
    const { seat, act, set } = ui.armed;
    if (set.has(id)) { disarm(); play(seat, act, id); }
    else { toast('Can\u2019t target that', E.canDo(S, seat, act, id) || 'Pick a glowing dot', 'bad', 2000); A.bad(); }
  }
  function openWheel(seat, act, x, y) {
    closeWheel();
    const w = document.createElement('div');
    w.className = 'wheel'; w.id = 'wheel';
    const R = 92;
    x = Math.max(R + 60, Math.min(innerWidth - R - 60, x)); y = Math.max(R + 30, Math.min(innerHeight - R - 30, y));
    w.style.left = x + 'px'; w.style.top = y + 'px';
    w.innerHTML = `<div class="hub" aria-hidden="true">${ico('bandage')}</div>` + E.CHANNELS.map((c, i) => {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      return `<button type="button" data-ch="${c}" style="left:${Math.cos(a) * R}px;top:${Math.sin(a) * R}px;--c:${board.CHANNEL_COLORS[c]};animation-delay:${i * 40}ms">${esc(D.channels[c].label)}</button>`;
    }).join('');
    document.body.appendChild(w);
    $$('#wheel button').forEach(b => { b.onclick = () => { closeWheel(); play(seat, act, b.dataset.ch); }; });
    $('#wheel button').focus();
    showBanner('Pick a route to harden · Esc cancels', false);
    $('#bn-x').onclick = () => { closeWheel(); disarm(); };
  }
  function closeWheel() { const w = $('#wheel'); if (w) w.remove(); $('#banner').hidden = true; }

  // ---------- performing an action, with its visual impact ----------
  function play(seat, act, target) { const r = perform(seat, act, target); if (r && r.ok) A.click(); return r; }
  function perform(seat, actId, target, opts) {
    if (actId === 'killswitch' && ui.fieldOrders && !(opts && opts.authorised) && humanList().length) {
      if (E.canDo(S, seat, actId)) return { ok: false };
      runTwoKeyGate(() => perform(seat, actId, target, { authorised: true }));
      return { ok: true };
    }
    const before = snap();
    const r = E.doAction(S, seat, actId, target);
    const p = byId[seat];
    if (!r.ok) { toast('Can\u2019t do that', r.reason, 'bad', 2400); A.bad(); return r; }
    const c = U.cards[seat][actId];
    const a = actDef(seat, actId);
    let line = `${feedWho(p)}: ${c.name}`;
    if (a.target === 'node') line += ` → ${nodeName(target)}`;
    if (a.target === 'channel') line += ` (${D.channels[target].label})`;
    if (!a.secret) wire(line, 'act', c.icon);
    impact(seat, actId, target, r);
    if (!a.secret) {
      const gain = r.detected.length + r.cured.length;
      if (gain) combo(seat, gain);
    }
    flyDeltas(before, target != null && a.target === 'node' ? board.screenPos(target) : center($('#stage')));
    if (actId === 'killswitch') { crawl('HALCYON PULLS GLOBAL KILL SWITCH ON RELAY AGENTS'); toast('Kill switch', 'Every Relay agent on Earth is frozen for the rest of this period.', 'flash', 4500); }
    if (actId === 'disclose') crawl('HALCYON CONFIRMS ITS RELAY PLATFORM IS THE SOURCE OF THE AI-AGENT WORM');
    if (actId === 'publish') crawl('RESEARCHER PUBLISHES FULL ANALYSIS OF CASCADE');
    if (actId === 'attribute') crawl('GOVERNMENT BLAMES A STATE ACTOR FOR CASCADE');
    if (actId === 'mandate') crawl('REGULATOR ORDERS EVERY FIRM TO REPORT AI-AGENT INCIDENTS');
    if (actId === 'throttle') crawl('STRATUS THROTTLES AGENT COMPUTE WORLDWIDE');
    (r.events || []).forEach(ev => { wire(D.events[ev], 'bad', 'news'); toast('Exposed', D.events[ev], 'bad', 5000); alarmFx(); });
    if (S.over) { endGame(); return r; }
    renderSeats(); renderHand(); renderHud();
    return r;
  }
  function impact(seat, actId, target, r) {
    const kind = U.cards[seat][actId].kind;
    const few = r.verified.length <= 4;
    r.verified.forEach((id, i) => setTimeout(() => {
      board.sweep(id);
      if (few && !r.detected.includes(id)) board.stamp(id, 'CLEAN', '#7dffb0');
    }, reduced ? 0 : i * 70));
    r.detected.forEach((id, i) => setTimeout(() => {
      board.stamp(id, 'INFECTED!', '#ff3d7f'); board.burst(id, '#ff3d7f', 18); board.shake(6); A.detect();
    }, reduced ? 0 : 260 + i * 170));
    if (r.detected.length) wire(`Found: ${r.detected.map(nodeName).join(', ')}`, 'bad', 'eye');
    r.cured.forEach(id => { ui.cured.add(id); board.burst(id, '#7dffb0', 34); board.stamp(id, 'CLEANED', '#7dffb0'); board.ripple(id, '#7dffb0', true); A.good(); });
    if (kind === 'shield') { board.shield(target); board.stamp(target, actId === 'freezeBank' ? 'FROZEN' : 'ISOLATED', '#c8d2eb'); }
    if (kind === 'bolt') { board.bolt(target); board.stamp(target, 'OFFLINE', '#ffd166'); board.shake(8); }
    if (kind === 'wave') { const ch = target || U.cards[seat][actId].channel; board.wave(ch); toast('Route hardened', D.channels[ch].label, 'good', 1800); }
    if (kind === 'sonar') board.sonar(actId === 'telemetry' ? '#4fe3c9' : '#c792ea');
    if (kind === 'freeze') { board.setFrost(1); board.sonar('#bfefff'); board.shake(14); alarmFx('shake'); A.boom(); }
    if (kind === 'slow') board.setSlow(1);
    if (kind === 'lock') board.lockSector('finance');
    if (kind === 'trust') pulseOrb();
  }
  function combo(seat, gain) {
    const now = performance.now();
    if (now > ui.combo.until) ui.combo.n = 0;
    const prev = ui.combo.n;
    ui.combo.n += gain; ui.combo.until = now + slow(9000);
    if (ui.combo.n < 2) return;
    const words = { 2: 'DOUBLE', 3: 'TRIPLE', 4: 'QUAD' };
    const el = $('#combo');
    const bonus = Math.floor(ui.combo.n / 3) > Math.floor(prev / 3);
    if (bonus) E.award(S, seat, 1, 2, 'combo');
    el.innerHTML = `${words[ui.combo.n] || 'COMBO ×' + ui.combo.n}!<small>${bonus ? '+2 TRUST · +1★ ' + esc(whoShort(byId[seat]).toUpperCase()) : 'KEEP IT GOING'}</small>`;
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    A.reveal();
    if (bonus) { pulseOrb(); renderHud(); }
  }

  // ---------- title, setup, briefings ----------
  function showTitle() {
    stopAllTimers(); closePeek(); closeWheel();
    $('#coach').hidden = true; $('#coach').innerHTML = '';
    document.body.classList.remove('urgent', 'alarm', 'danger');
    $('#app').hidden = true; $('#bg').hidden = false;
    globe.setRunning(true);
    ui.phase = 'title';
    open(`<div class="title-wrap"><div class="title-card">
      <div class="kicker">A real-time crisis game for six decision makers</div>
      <h1 class="wordmark" id="ov-title">CASCADE</h1>
      <p class="tagline">A poisoned plugin is turning the world\u2019s AI agents against the companies that run them. You have 72 hours.</p>
      <div class="pills"><span>${ico('hand')} play cards on a live board</span><span>${ico('users')} vote on hard calls</span><span>${ico('dice')} draft wildcards</span><span>${ico('siren')} real-world field orders</span></div>
      <div class="row center"><button class="primary" id="go" autofocus>Set up a game</button><button id="rules0">How to play</button></div>
      <p class="disclaimer">1–12 players, teams welcome · one shared screen · about 50 minutes. Every person, company and agency in play is fictional; the scenario is built from real incidents, cited in the debrief.</p>
    </div></div>`, 'title');
    $('#go').onclick = () => { A.unlock(); A.click(); showSetup(); };
    $('#rules0').onclick = () => showRules();
  }

  function showSetup() {
    open(`<div class="sheet">
      <div class="kicker">Set up</div>
      <h2 id="ov-title">Who\u2019s at the table?</h2>
      <p class="lede">Add everyone who’s playing and pick their character. Empty characters are played by the computer. More than six people? Share a character as a team.</p>
      <div class="setup-grid">
        <div class="players">
          <div class="pc-head"><b>Players</b>
            <span class="stepper" role="group" aria-label="Number of players"><button type="button" id="pminus" aria-label="One fewer player">−</button><output id="pcount" aria-live="polite">${ui.players.length}</output><button type="button" id="pplus" aria-label="One more player">+</button></span>
            <button type="button" id="deal" class="ghost">Deal seats evenly</button></div>
          <div id="prows" class="prows"></div>
          <div id="seatsum" class="seatsum" aria-live="polite"></div>
        </div>
        <div>
          <div class="opt"><b>Difficulty</b><span class="seg" role="radiogroup" aria-label="Difficulty">${Object.keys(TIMES).map(k => `<label><input type="radio" name="diff" value="${k}" ${ui.difficulty === k ? 'checked' : ''}><span>${TIMES[k].label}</span></label>`).join('')}</span>
            <p id="diff-desc"></p></div>
          <div class="opt"><label class="check"><input type="checkbox" id="fld" ${ui.fieldOrders ? 'checked' : ''}> <span><b>Field orders</b>: real-world tasks. Stand up, whisper codes, give a press statement, hold keys together. (Recommended)</span></label>
            <label class="check"><input type="checkbox" id="tut" ${ui.tutorial ? 'checked' : ''}> Guided tour in the first period</label>
            <label class="check"><input type="checkbox" id="snd" ${A.isMuted() ? '' : 'checked'}> Sound and alarms</label></div>
          <div class="opt"><b>Before you start</b><p>Big screen, everyone standing room. One person drives the mouse, or pass it around. You\u2019ll need a pen and a scrap of paper.</p></div>
        </div>
      </div>
      <div class="row end"><button id="back">Back</button><button class="primary" id="begin">Hand out secret briefings</button></div>
    </div>`);
    const upd = () => { const d = $('input[name=diff]:checked').value; $('#diff-desc').textContent = `${TIMES[d].desc} Votes ${TIMES[d].decide}s · operations ${TIMES[d].ops / 60} min · flash calls ${TIMES[d].flash}s.`; };
    $$('input[name=diff]').forEach(i => { i.onchange = upd; });
    upd();
    // players panel
    const fewest = () => seats.map(p => p.id).sort((a, b) => ui.players.filter(x => x.seat === a).length - ui.players.filter(x => x.seat === b).length || seats.findIndex(s => s.id === a) - seats.findIndex(s => s.id === b))[0];
    const drawPlayers = () => {
      $('#pcount').textContent = ui.players.length;
      $('#pminus').disabled = ui.players.length <= 1;
      $('#pplus').disabled = ui.players.length >= MAX_PLAYERS;
      $('#prows').innerHTML = ui.players.map((x, i) => `<div class="prow"><span class="pnum" style="--accent:${byId[x.seat].accent}">${i + 1}</span>
        <input type="text" maxlength="18" value="${esc(x.name)}" data-i="${i}" aria-label="Player ${i + 1} name" autocomplete="off" spellcheck="false">
        <select data-i="${i}" aria-label="Character for player ${i + 1}">${seats.map(p => `<option value="${p.id}" ${x.seat === p.id ? 'selected' : ''}>${esc(p.first)} · ${esc(p.org)}</option>`).join('')}</select></div>`).join('');
      $$('#prows input').forEach(inp => { inp.oninput = () => { ui.players[inp.dataset.i].name = inp.value.trim() || 'Player ' + (+inp.dataset.i + 1); drawSeats(); }; });
      $$('#prows select').forEach(sel => { sel.onchange = () => { ui.players[sel.dataset.i].seat = sel.value; drawPlayers(); }; });
      drawSeats();
    };
    const drawSeats = () => {
      syncHumans();
      $('#seatsum').innerHTML = seats.map(p => { const names = pn(p); return `<div class="ss${names ? '' : ' cpu'}" style="--accent:${p.accent}"><span class="ph">${face(p)}</span><span><b>${esc(p.first)}</b><small>${esc(p.role)}</small><em>${names ? esc(names) : 'Computer'}</em></span></div>`; }).join('');
    };
    $('#pplus').onclick = () => { if (ui.players.length >= MAX_PLAYERS) return; ui.players.push({ name: 'Player ' + (ui.players.length + 1), seat: fewest() }); drawPlayers(); const ins = $$('#prows input'); ins[ins.length - 1].focus(); ins[ins.length - 1].select(); };
    $('#pminus').onclick = () => { if (ui.players.length > 1) { ui.players.pop(); drawPlayers(); } };
    $('#deal').onclick = () => { ui.players.forEach((x, i) => { x.seat = seats[i % seats.length].id; }); drawPlayers(); };
    drawPlayers();
    $('#back').onclick = showTitle;
    $('#begin').onclick = () => {
      ui.players.forEach((x, i) => { x.name = (x.name || '').trim() || 'Player ' + (i + 1); });
      try { localStorage.setItem('cascade-players', JSON.stringify(ui.players)); } catch (e) { /* storage unavailable */ }
      syncHumans();
      ui.difficulty = $('input[name=diff]:checked').value;
      ui.tutorial = $('#tut').checked;
      ui.fieldOrders = $('#fld').checked;
      A.setMuted(!$('#snd').checked);
      syncSoundBtn();
      newGame();
    };
  }

  function newGame() {
    const seed = params.get('seed') ? Number(params.get('seed')) : undefined;
    S = E.createGame({ seed, difficulty: ui.difficulty, names: D.orgNames });
    Object.assign(ui, { truth: false, cured: new Set(), wire: [], crawl: [], roundLog: [], paused: false, afterFlash: null, armed: null, combo: { n: 0, until: 0 }, fields: [], lastDelta: { fraud: 0, patients: 0, households: 0 } });
    const first = humanList()[0];
    ui.seat = first ? first.id : 'lab';
    $('#wire').innerHTML = '';
    board.setWorld(S.nodes, S.edges);
    board.resetView(); board.setFrost(0); board.setSlow(0);
    buildHud();
    crawl('BREAKING: AI PROCUREMENT AGENTS PLACING UNAUTHORISED ORDERS');
    briefings(humanList().map(p => p.id), 0);
  }

  function briefings(list, i) {
    if (i >= list.length) return enterApp();
    const p = byId[list[i]];
    open(`<div class="sheet narrow curtain">
      <div class="kicker">Secret briefing ${i + 1} of ${list.length}</div>
      <div class="ph">${face(p)}</div>
      <h2 id="ov-title">Pass the laptop to ${esc(pn(p) || p.name)}</h2>
      <p>You play <b>${esc(p.name)}</b>, ${esc(p.role)}, ${esc(p.org)}. Everyone else, look away.</p>
      <div class="row center"><button class="primary" id="me" autofocus>I\u2019m ${esc(seatPlayers(p.id).length > 1 ? 'on team ' + p.first : whoShort(p))}. Show me</button></div>
    </div>`);
    $('#me').onclick = () => {
      A.click();
      const cards = E.ACTIONS[p.id].filter(a => !a.secret).map(a => U.cards[p.id][a.id]);
      open(`<div class="sheet">
        <div class="kicker">Eyes only · ${esc(p.org)}</div>
        <div class="dossier"><div class="ph">${face(p)}</div><div>
          <h2 id="ov-title">${esc(p.name)}</h2>
          <p class="lede" style="margin:0">${esc(p.bio)}</p>
          <div class="box"><h4>${ico('star')} Public goal (scored every period)</h4><p>${esc(p.mandate)}</p></div>
          <div class="box secret"><h4>${ico('lock')} Secret goal (scored at the end)</h4><p>${esc(p.secret)}</p></div>
          <div class="box"><h4>${ico('hand')} Your cards</h4><p>${cards.map(c => `<span class="chip good" style="margin:2px">${ico(c.icon)} ${esc(c.name)}</span>`).join(' ')}</p></div>
        </div></div>
        <div class="row end"><button class="primary" id="ok" autofocus>Got it. Hide my briefing</button></div>
      </div>`);
      $('#ok').onclick = () => briefings(list, i + 1);
    };
  }

  function enterApp() {
    close();
    $('#bg').hidden = true; globe.setRunning(false);
    $('#app').hidden = false;
    board.resize();
    setSeat(ui.seat);
    renderHud();
    startPeriod();
  }

  // ---------- 1. emergency alert ----------
  function startPeriod() {
    const alert = E.startRound(S);
    ui.roundLog = []; ui.cured = new Set();
    ui.startMeters = snap();
    ui.lastDelta = { fraud: 0, patients: 0, households: 0 };
    board.setFrost(0); board.setSlow(0);
    $('#wild-badge').hidden = true;
    setPhase('alert');
    clearTimerDisplay('alert');
    renderSeats(); renderHand(); renderHud();
    const d = D.dilemmas[S.round];
    const tiles = [];
    if (alert.overnight) tiles.push(['bio', `${alert.overnight} suspicious transfer${alert.overnight > 1 ? 's' : ''} overnight`]);
    alert.effects.forEach(e => {
      const tpl = D.alerts[e.kind];
      if (!tpl) return;
      if (e.node != null) board.ripple(e.node, '#ff3d7f', true);
      (e.nodes || []).forEach(id => { if (S.nodes[id].detected) board.ripple(id, '#ff3d7f', true); });
      const txt = tpl.replace('{node}', e.node != null ? nodeName(e.node) : '').replace('{nodes}', e.nodes ? e.nodes.map(nodeName).join(' and ') : '');
      tiles.push([{ 'hospital-hit': 'hospital', mules: 'money', 'memo-leak': 'news', 'sample-leak': 'vial', mutation: 'bio' }[e.kind] || 'siren', txt]);
    });
    tiles.forEach(([ic, t]) => wire(t, 'bad', ic));
    crawl(d.headline.toUpperCase());
    A.alarm(); alarmFx();
    const firstLine = d.body.split(/(?<=\.)\s/)[0];
    open(`<div class="alert2" role="alertdialog" aria-labelledby="ov-title">
      <div class="eas-band"><span>⚠ EMERGENCY ALERT</span><span>PERIOD ${S.round} / 6</span></div>
      <div class="a-body"><div class="a-ico">${ico(U.alertIcons[S.round])}</div><div>
        <div class="a-clock">${d.clock} · ${d.time} LOCAL</div>
        <h2 id="ov-title">${esc(d.headline)}</h2>
        <p class="a-line">${esc(firstLine)}</p>
        ${tiles.length ? `<div class="impacts">${tiles.map(([ic, t], i) => `<div class="impact" style="--i:${i}">${ico(ic)}<span>${esc(t)}</span></div>`).join('')}</div>` : ''}
        <details><summary>ⓘ Full briefing and the real facts</summary><p>${esc(d.body)}</p><ul>${d.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul></details>
        <div class="row end"><button class="danger" id="todec" autofocus>${ico('users')} Convene the room →</button></div>
      </div></div></div>`, 'alarm');
    autoButton($('#todec'), 25, showDecision);
    ui.test.next = () => $('#todec') && $('#todec').click();
    say('Emergency alert. ' + d.headline + '. ' + d.body);
  }

  // ---------- 2. the vote ----------
  function showDecision() {
    stopAllTimers();
    setPhase('decision');
    A.click();
    const d = D.dilemmas[S.round];
    const ed = E.DILEMMAS[S.round];
    const owner = byId[ed.owner];
    const humanOwner = ui.humans[owner.id];
    const votes = {};
    let picked = humanOwner ? owner.id : null, decided = false;
    const token = p => `<button type="button" class="token${p.id === owner.id ? ' owner' : ''}${ui.humans[p.id] ? '' : ' auto'}" data-seat="${p.id}" style="--accent:${p.accent}" aria-label="${esc(who(p))} vote token${p.id === owner.id ? ' (decides)' : ''}" title="${esc(who(p))}"><span class="av">${face(p)}</span></button>`;
    open(`<div class="vote" style="--accent:${owner.accent}">
      <div class="v-top"><div class="v-owner">${face(owner)}</div>
        <div class="grow"><div class="kicker" style="margin:0">${d.clock} · ♛ ${esc(who(owner))} decides${humanOwner ? '' : ' (computer)'}</div><h2 id="ov-title">${esc(d.question)}</h2>
        <p class="v-sub">Drag your face onto an option. ♛ ${esc(owner.first)}\u2019s vote decides: hold <b>LOCK IN</b>. Everyone who backed the final call earns ★1. No call when the clock runs out: <i>${esc(d.timeout)}</i></p></div>
        <div class="bigclock" id="dclock"><span>${T().decide}</span></div></div>
      <div class="v-opts">${ed.options.map((k, i) => {
        const o = d.options[k], v = U.options[k];
        return `<div class="vopt" data-opt="${k}" role="button" tabindex="0" style="--i:${i};--rot:${i % 2 ? 2 : -2}deg" aria-label="Option ${i + 1}: ${esc(o.label)}">
          <span class="o-n">${i + 1}</span><button type="button" class="o-more" aria-expanded="false" aria-label="Details for option ${i + 1}">i</button>
          <div class="o-ico">${ico(v.icon)}</div><b>${esc(v.short)}</b><div class="chips">${v.chips.map(chip).join('')}</div>
          <div class="o-detail" hidden><b style="font-size:13px">${esc(o.label)}</b><br>+ ${esc(o.pro)}<br>− ${esc(o.con)}</div><div class="o-votes"></div></div>`;
      }).join('')}</div>
      <div class="tokens" id="tokens"><p>${humanOwner ? 'Click a face, then an option, or drag it. Keys 1–3 move the ♛ vote.' : 'The computer is deciding for ' + esc(owner.first) + '. Everyone else can still vote.'}</p>${seats.map(token).join('')}</div>
      <div id="verdict"></div>
    </div>`, 'alarm');
    const tile = k => $(`.vopt[data-opt="${k}"]`);
    function place(seat, k) {
      if (decided || !tile(k)) return;
      votes[seat] = k;
      const tok = $(`.token[data-seat="${seat}"]`);
      tile(k).querySelector('.o-votes').appendChild(tok);
      tok.classList.remove('picked', 'placed'); void tok.offsetWidth; tok.classList.add('placed');
      A.click();
      const count = {};
      Object.values(votes).forEach(v => { count[v] = (count[v] || 0) + 1; });
      const top = Math.max(...Object.values(count));
      $$('.vopt').forEach(t => t.classList.toggle('lead', count[t.dataset.opt] === top));
      if (seat === owner.id) {
        $$('.lockbtn').forEach(b => b.remove());
        if (humanOwner) addLock(k);
        else later(() => decide(k), 1600);
      }
      picked = humanOwner ? owner.id : null;
    }
    function addLock(k) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lockbtn'; b.innerHTML = `<i></i><span>${ico('lock')} HOLD TO LOCK IN</span>`;
      tile(k).appendChild(b);
      let h = null;
      const start = e => {
        e.stopPropagation(); e.preventDefault();
        const t0 = performance.now(), dur = reduced ? 300 : slow(1100);
        h = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / dur); b.style.setProperty('--hold', (p * 100) + '%'); if (p >= 1) { clearInterval(h); decide(k); } }, 30);
      };
      const stop = () => { if (h) clearInterval(h); h = null; if (!decided) b.style.setProperty('--hold', '0%'); };
      b.addEventListener('pointerdown', start); b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop);
      b.addEventListener('click', e => { e.stopPropagation(); if (e.detail === 0) decide(k); });
    }
    // tokens: drag or click-to-pick
    $$('.token').forEach(tok => {
      const seat = tok.dataset.seat;
      if (!ui.humans[seat]) return;
      tok.addEventListener('pointerdown', e => {
        if (decided) return;
        e.preventDefault();
        const st = { x: e.clientX, y: e.clientY, drag: false };
        const mv = ev => {
          if (!st.drag && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) > 8) { st.drag = true; st.g = tok.cloneNode(true); st.g.classList.add('ghost'); document.body.appendChild(st.g); }
          if (!st.drag) return;
          st.g.style.left = (ev.clientX - 24) + 'px'; st.g.style.top = (ev.clientY - 24) + 'px';
          $$('.vopt').forEach(t => t.classList.remove('drop'));
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          const t = el && el.closest('.vopt'); if (t) t.classList.add('drop');
        };
        const up = ev => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          if (st.g) st.g.remove();
          if (decided) return;
          $$('.vopt').forEach(t => t.classList.remove('drop'));
          if (!st.drag) { picked = seat; $$('.token').forEach(x => x.classList.toggle('picked', x === tok)); return; }
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          const t = el && el.closest('.vopt');
          if (t) place(seat, t.dataset.opt);
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
      tok.addEventListener('click', e => { if (e.detail === 0) { picked = seat; $$('.token').forEach(x => x.classList.toggle('picked', x === tok)); } });
    });
    $$('.vopt').forEach(t => {
      const go = () => { if (picked) place(picked, t.dataset.opt); else toast('Pick a face first', 'Click a face below, then an option.', '', 2000); };
      t.addEventListener('click', e => { if (e.target.closest('.o-more, .lockbtn, .token')) return; go(); });
      t.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === t) { e.preventDefault(); go(); } });
      const more = t.querySelector('.o-more');
      more.onclick = e => { e.stopPropagation(); const det = t.querySelector('.o-detail'); det.hidden = !det.hidden; more.setAttribute('aria-expanded', String(!det.hidden)); };
    });
    ui.voteKey = e => { if (!decided && humanOwner && /^[1-3]$/.test(e.key) && ed.options[Number(e.key) - 1]) place(owner.id, ed.options[Number(e.key) - 1]); };
    // auto voters
    seats.filter(p => !ui.humans[p.id]).forEach((p, i) => later(() => {
      if (decided) return;
      const k = p.id === owner.id || Math.random() < 0.7 ? E.autoDilemma(S) : ed.options[Math.floor(Math.random() * ed.options.length)];
      place(p.id, ed.options.includes(k) ? k : ed.options[0]);
    }, 1800 + i * 900));
    const timer = new Timer(T().decide, {
      label: 'to decide', clock: '#dclock',
      second: sec => { if (sec <= 10 && sec > 0) { A.tick(); document.body.classList.add('urgent'); } },
      end: () => decide(votes[owner.id] || null)
    });
    ui.test.decide = k => { place(owner.id, k); decide(k); };
    function decide(key) {
      if (decided) return;
      decided = true;
      ui.voteKey = null;
      timer.stop();
      document.body.classList.remove('urgent');
      clearTimerDisplay('decided');
      const before = snap();
      const r = E.resolveDilemma(S, key);
      $$('.lockbtn').forEach(b => b.remove());
      $$('.vopt').forEach(t => t.classList.add(t.dataset.opt === r.choice ? 'chosen' : 'lost'));
      const tileEl = tile(r.choice);
      const backers = seats.filter(p => p.id !== owner.id && votes[p.id] === r.choice);
      backers.forEach(p => { E.award(S, p.id, 1, 0, 'backed the call'); const tk = $(`.token[data-seat="${p.id}"]`); if (tk) { const [x, y] = center(tk); floatNote(x, y - 20, '+1★'); } });
      const o = d.options[r.choice];
      const res = r.result && D.results[r.id + ':' + r.result];
      const bad = r.timedOut || r.result === 'fake' || r.result === 'blowback' || r.result === 'lost';
      wire(`Vote, called by ${feedWho(owner)}: ${r.timedOut ? 'no call, clock ran out' : o.label}${res ? '. ' + res : ''}`, bad ? 'bad' : 'warn', 'users');
      crawl(r.timedOut ? 'NO DECISION AS CRISIS DEEPENS' : o.label.toUpperCase());
      (bad ? A.bad : A.good)();
      if (tileEl) flyDeltas(before, center(tileEl));
      renderSeats();
      if (S.over) { setTimeout(endGame, 1300); return; }
      const nVotes = Object.keys(votes).length;
      const txt = (r.timedOut ? d.timeout : `${who(owner)} locked in: ${o.label}.`) + (res ? ' ' + res : '') + (nVotes > 1 ? ` ${backers.length} of ${nVotes - 1} other voices backed it.` : '');
      $('#verdict').innerHTML = `<div class="verdict2 ${bad ? 'bad' : ''}"><p>${esc(txt)}</p><button class="primary" id="tonext">${ico('dice')} Draw wildcards →</button></div>`;
      $('#tonext').focus();
      autoButton($('#tonext'), 10, showWild);
      ui.test.next = () => $('#tonext') && $('#tonext').click();
    }
  }

  // ---------- 3. wildcard draft ----------
  function showWild() {
    stopAllTimers();
    setPhase('wild');
    const hand = E.drawWildcards(S);
    let done = false;
    A.flash();
    open(`<div class="draft">
      <div class="top"><div><div class="kicker">${E.CLOCK[S.round - 1]} · wildcard</div><h2 id="ov-title">Pick one. Fast.</h2></div><div class="bigclock" id="wclock"><span>${T().wild}</span></div></div>
      <p class="lede">Anyone can grab it. Argue, then click. If nobody picks, fate chooses.</p>
      <div class="wcards">${hand.map((k, i) => {
        const w = U.wildcards[k], rar = E.WILDCARDS[k].rarity;
        return `<button type="button" class="wcard r-${rar}" data-w="${k}" style="--i:${i};--rot:${i === 0 ? -10 : 10}deg" aria-label="${esc(U.rarityLabel[rar])} wildcard: ${esc(w.name)}. ${esc(w.text)}">
          <span class="wi"><span class="wb">?</span><span class="wf"><span class="rar">${esc(U.rarityLabel[rar])}</span><span class="wico">${ico(w.icon)}</span><span class="wn">${esc(w.name)}</span><span class="wt">${esc(w.text)}</span></span></span></button>`;
      }).join('')}</div>
      <div id="wres"></div></div>`, 'flashmode');
    $$('.wcard').forEach(b => {
      b.onclick = () => choose(b.dataset.w);
      if (!reduced) b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 18 + 'deg'); b.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 18 + 'deg'); });
    });
    later(() => { const f = $('.wcard'); if (f && !done) f.focus({ preventScroll: true }); }, 900);
    const timer = new Timer(T().wild, { label: 'wildcard', clock: '#wclock', second: s => { if (s <= 5 && s > 0) A.tick(); }, end: () => choose(null) });
    if (!humanList().length) later(() => choose(E.autoWildcard(S)), 2500);
    ui.test.wild = k => choose(k || hand[0]);
    function choose(k) {
      if (done) return;
      done = true; timer.stop();
      const before = snap();
      const r = E.playWildcard(S, k);
      const w = U.wildcards[r.id];
      $$('.wcard').forEach(b => { b.disabled = true; b.classList.add(b.dataset.w === r.id ? 'picked' : 'gone'); });
      A.reveal();
      const finish = () => {
        wildImpact(r, before);
        const rar = E.WILDCARDS[r.id].rarity;
        const badge = $('#wild-badge');
        badge.hidden = false; badge.style.setProperty('--r', { common: '#8ab4ff', rare: '#c792ea', legendary: '#ffd166', gamble: '#7dffb0', cursed: '#ff3d7f' }[rar]);
        badge.innerHTML = `${ico(w.icon)} ${esc(w.name)}`;
        let msg = r.timedOut ? `Time\u2019s up. Fate chose ${w.name}.` : `${w.name}!`;
        if (r.coin) msg += r.coin === 'heads' ? ' HEADS: infections exposed.' : ' TAILS: the worm spreads and adapts.';
        if (r.id === 'clawback') msg += ` ${fmt('fraud', r.amount)} recovered.`;
        $('#wres').innerHTML = `<div class="verdict2 ${r.coin === 'tails' || rar === 'cursed' ? 'bad' : ''}"><p>${esc(msg)}</p><button class="primary" id="tofield">${ui.fieldOrders && fieldFor(S.round) ? ico('siren') + ' Field order →' : ico('zap') + ' Start operations →'}</button></div>`;
        wire(`Wildcard: ${w.name}${r.coin ? ' (' + r.coin + ')' : ''}`, r.coin === 'tails' || rar === 'cursed' ? 'bad' : 'good', w.icon);
        $('#tofield').focus();
        autoButton($('#tofield'), 8, afterWild);
        ui.test.next = () => $('#tofield') && $('#tofield').click();
      };
      if (r.coin) {
        const spin = (r.coin === 'heads' ? 1800 : 1980);
        $('#wres').innerHTML = `<div class="coin" style="--spin:${spin}deg;--spin-half:${spin / 2}deg" aria-label="Coin flip: ${r.coin}"><div class="heads">HEADS</div><div class="tails">TAILS</div></div>`;
        later(finish, reduced ? 100 : 1900);
      } else later(finish, 700);
    }
  }
  function wildImpact(r, before) {
    const k = r.id;
    if (k === 'overclock' || k === 'devil') { renderSeats(); renderHand(); $$('#seats .seatb').forEach(b => { const [x, y] = center(b); floatNote(x, y - 30, k === 'devil' ? '+2 AP' : '+1 AP'); }); }
    if (k === 'hotfix') board.wave(r.channel);
    if (k === 'honeypot') board.sonar('#ffb347');
    if (k === 'coldsnap') { board.setFrost(0.6); board.sonar('#bfefff'); }
    if (k === 'devil' || k === 'darkweb') { alarmFx(); A.bad(); }
    if (k === 'gamble' && r.coin === 'tails') board.shake(10);
    r.verified.forEach((id, i) => setTimeout(() => board.sweep(id), i * 120));
    r.detected.forEach((id, i) => setTimeout(() => { board.stamp(id, 'EXPOSED', '#ff3d7f'); board.burst(id, '#ff3d7f', 16); A.detect(); }, 400 + i * 160));
    if (r.detected.length) wire(`Exposed: ${r.detected.map(nodeName).join(', ')}`, 'bad', 'eye');
    flyDeltas(before, center($('#stage')));
  }
  function afterWild() {
    stopAllTimers();
    const f = ui.fieldOrders && fieldFor(S.round);
    if (f && humanList().length) runField(f, startOps); else startOps();
  }

  // ---------- 4. field orders: the real world ----------
  const pickSeat = prefs => { const h = humanList(); return prefs.map(id => h.find(p => p.id === id)).find(Boolean) || h[0]; };
  function fieldFor(round) {
    const F = {
      1: { kind: 'honor', icon: 'users', title: 'Roll call', seat: null,
        task: () => 'Everyone <b>stand up</b>. Going round the room, say your <b>name</b>, your <b>organisation</b>, and the <b>one thing you\u2019re most afraid of</b>. Sit down when everyone has spoken.',
        real: 'Real incident bridges open with a roll call so everyone knows who owns which decision.', win: { ap: 1 }, winText: '+1 action point for every seat', lose: { trust: -3 }, loseText: 'Trust −3' },
      2: { kind: 'honor', icon: 'doc', title: 'Paper mode', seats: ['hospital'],
        task: p => `<b>${esc(who(p))}</b>: grab paper and a pen. Write <b>PAPER MODE</b> in huge letters and <b>hold it up</b> for the room. Everyone else: <b>clap three times</b> when you see it.`,
        real: 'In the 2024 Change Healthcare attack, pharmacies and clinics fell back to paper and phones for weeks.', win: { patients: -40 }, winText: '40 fewer patients harmed', lose: { patients: 40 }, loseText: '40 more patients harmed' },
      3: { kind: 'code', icon: 'money', title: 'Call-back check', seats: ['lab', 'researcher', 'cyber'], to: ['regulator', 'hospital', 'cloud'],
        task: (p, q) => `A $40M transfer \u201capproved by Halcyon\u201d is waiting. <b>${esc(who(p))}</b> sees a code. Walk over and <b>whisper it</b> to <b>${esc(who(q))}</b>, who types it in. No writing it down.`,
        real: 'Banks stop CEO-fraud by verifying out-of-band: a call back on a known number, never a reply to the request.', win: { fraud: -60 }, winText: 'Transfer blocked: −$60M fraud', lose: { fraud: 80 }, loseText: 'Transfer goes through: +$80M fraud' },
      4: { kind: 'speech', icon: 'mic', title: 'Press conference', seats: ['lab', 'regulator', 'cyber'],
        task: p => `<b>${esc(who(p))}</b>: <b>stand up</b> and give a 20-second statement to the press (the room) about the ransom. No notes. Then everyone else votes: <b>thumbs up or down</b>.`,
        real: 'Colonial Pipeline\u2019s CEO testified publicly about paying a $4.4M ransom. How leaders talk shapes public trust.', win: {}, winText: 'Each thumb up +2 trust', lose: { trust: -4 }, loseText: 'No statement: trust −4' },
      5: { kind: 'honor', icon: 'zapoff', title: 'Air-gap drill', seat: null,
        task: () => 'Air gap now. Everyone puts their <b>phone face down in one pile</b> in the middle of the table. Nobody touches the pile until the game ends.',
        real: 'Responders cut infected networks off from everything else, sometimes physically, to stop a worm moving.', win: { ap: 1 }, winText: '+1 action point for every seat', lose: { trust: -3 }, loseText: 'Trust −3' },
      6: { kind: 'twokey', icon: 'lock', title: 'Two-person rule', seats: ['cloud', 'cyber', 'lab'], to: ['cyber', 'regulator', 'hospital'],
        task: (p, q) => `Midnight procedures need two keyholders. <b>${esc(who(p))}</b> and <b>${esc(who(q))}</b>: each <b>hold your key</b> (or press and hold your button) <b>at the same time</b> for 3 seconds.`,
        real: 'Critical systems use two-person integrity: no single person can launch, wipe or shut down alone.', win: { trust: 4 }, winText: 'Trust +4', lose: { trust: -6 }, loseText: 'Trust −6' }
    };
    return F[round];
  }
  function runTwoKeyGate(onOk) {
    if (ui.opsTimer) ui.opsTimer.hold = true;
    const prev = ui.phase;
    const f = { kind: 'twokey', icon: 'power', title: 'Kill switch: two keys', seats: ['lab'], to: ['cloud', 'cyber', 'researcher', 'regulator', 'hospital'],
      task: (p, q) => `Nobody pulls the global kill switch alone. <b>${esc(who(p))}</b> and <b>${esc(who(q))}</b>: hold your keys <b>at the same time</b> for 3 seconds to authorise. Or let go and walk away.`,
      real: 'Two-person integrity: the most dangerous switches need two people to turn them.', win: {}, winText: 'Authorised', lose: {}, loseText: 'Not authorised. The card is not played.' };
    runField(f, ok => {
      setPhase(prev === 'flash' ? 'ops' : prev);
      if (ui.opsTimer) ui.opsTimer.hold = false;
      if (ok) onOk(); else renderHand();
    }, true);
  }
  function runField(f, next, gate) {
    if (!gate) { stopAllTimers(); setPhase('field'); }
    const h = humanList();
    const p = f.seats ? pickSeat(f.seats) : null;
    const others = h.filter(x => !p || (x.id !== p.id && !sharePlayer(x, p)));
    const q = f.to ? (f.to.map(id => others.find(x => x.id === id)).find(Boolean) || others[0] || pickSeat(f.to.filter(x => !p || x !== p.id)) || h.find(x => !p || x.id !== p.id) || p) : null;
    let finished = false;
    A.alarm();
    open(`<div class="field" role="alertdialog" aria-labelledby="ov-title">
      <div class="field-band"><span>◉ FIELD ORDER · REAL WORLD</span><span>DO IT FOR REAL</span></div>
      <div class="field-body"><div><div class="kicker" style="color:#2ee6a6">${ico(f.icon)} ${esc(f.title)}</div><h2 id="ov-title">${esc(f.title)}</h2><p class="do">${f.task(p, q)}</p></div>
        <div class="bigclock" id="fclock"><span>${T().field}</span></div>
        <div class="stakes"><span class="chip good">${ico('check')} ${esc(f.winText)}</span><span class="chip bad">${ico('x')} ${esc(f.loseText)}</span></div>
        <div class="act" id="fact"></div>
        <p class="why-real">${esc(f.real)}</p></div></div>`, 'flashmode');
    const timer = new Timer(T().field, { label: 'field order', clock: '#fclock', second: s => { if (s <= 5 && s > 0) A.tick(); }, end: () => finish(false) });
    const act = $('#fact');
    function finish(ok, extra) {
      if (finished) return;
      finished = true; timer.stop();
      document.removeEventListener('keydown', keyDown); document.removeEventListener('keyup', keyUp);
      const before = snap();
      const delta = Object.assign({}, ok ? f.win : f.lose, extra || {});
      if (Object.keys(delta).length) E.adjust(S, delta, f.title + (ok ? ' done' : ' failed'));
      ui.fields.push({ round: S.round, title: f.title, ok });
      (ok ? A.good : A.bad)();
      act.innerHTML = `<div class="fresult ${ok ? 'good' : 'bad'}">${ok ? '✓ ORDER COMPLETE' : '✗ ORDER FAILED'}</div>`;
      wire(`Field order: ${f.title} ${ok ? 'complete' : 'failed'}${[p, q].filter(Boolean).length ? ' (' + [...new Set([p, q].filter(Boolean).map(x => pn(x) || x.first))].join(', ') + ')' : ''}`, ok ? 'good' : 'bad', f.icon);
      flyDeltas(before, center(act));
      renderSeats(); renderHand();
      if (S.over) { setTimeout(endGame, 1200); return; }
      later(() => { close(); next(ok); }, 1500);
    }
    ui.test.field = ok => finish(ok !== false);
    let keyDown = () => {}, keyUp = () => {};
    if (f.kind === 'honor') {
      act.innerHTML = `<button class="primary" id="fdone" style="min-height:60px;font-size:18px;padding:0 30px">${ico('check')} Done. We did it</button>`;
      $('#fdone').onclick = () => finish(true);
      $('#fdone').focus();
    } else if (f.kind === 'speech') {
      act.innerHTML = `<button class="primary" id="fspeak" style="min-height:60px;font-size:18px">${ico('mic')} ${esc(whoShort(p))} starts speaking</button>`;
      $('#fspeak').focus();
      $('#fspeak').onclick = () => {
        act.innerHTML = `<div class="bigclock" id="sclock" style="--cc:#ffd166"><span>20</span></div><p style="font-size:18px;margin:0">${esc(whoShort(p))} has the floor…</p><button id="fstop">Finished early</button>`;
        const st = new Timer(20, { show: false, clock: '#sclock', end: votesUi });
        $('#fstop').onclick = () => { st.stop(); votesUi(); };
      };
      function votesUi() {
        if (finished) return;
        let up = 0, down = 0;
        const room = Math.max(1, h.length - 1);
        A.flash();
        act.innerHTML = `<p style="width:100%;text-align:center;margin:0;font-size:17px">Everyone else: <b>thumbs up or down, now!</b> Count them in.</p>
          <div class="thumbs"><button id="u-" aria-label="One fewer thumb up">−</button><span class="count" id="uc">👍 0</span><button id="u+" aria-label="One more thumb up">+</button></div>
          <div class="thumbs"><button id="d-" aria-label="One fewer thumb down">−</button><span class="count" id="dc">👎 0</span><button id="d+" aria-label="One more thumb down">+</button></div>
          <button class="primary" id="fcount">Count the room</button>`;
        const upd = () => { $('#uc').textContent = '👍 ' + up; $('#dc').textContent = '👎 ' + down; };
        $('#u+').onclick = () => { up = Math.min(room, up + 1); upd(); }; $('#u-').onclick = () => { up = Math.max(0, up - 1); upd(); };
        $('#d+').onclick = () => { down = Math.min(room, down + 1); upd(); }; $('#d-').onclick = () => { down = Math.max(0, down - 1); upd(); };
        $('#fcount').onclick = () => finish(up >= down, { trust: Math.max(-8, Math.min(8, (up - down) * 2)) });
        $('#u+').focus();
      }
    } else if (f.kind === 'code') {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      act.innerHTML = `<button class="primary" id="fsee" style="min-height:60px;font-size:17px">${ico('eye')} I\u2019m ${esc(whoShort(p))}. Everyone else look away. Show the code</button>`;
      $('#fsee').focus();
      $('#fsee').onclick = () => {
        act.innerHTML = `<div class="codebox" aria-live="polite">${code}</div><p style="width:100%;text-align:center;margin:0">Memorise it. Hiding in <b id="hidein">4</b>…</p>`;
        let n = 4;
        const iv = setInterval(() => { n -= 1; if ($('#hidein')) $('#hidein').textContent = n; if (n <= 0 || finished) { clearInterval(iv); pad(); } }, slow(1000));
      };
      function pad() {
        if (finished) return;
        let typed = '', tries = 3;
        act.innerHTML = `<p style="width:100%;text-align:center;margin:0;font-size:17px">${esc(whoShort(p))}: go and whisper it. <b>${esc(who(q))}</b>: type it.</p>
          <div class="codebox" id="cbox">····</div>
          <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map(k => `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k === '✓' ? 'Submit' : k}">${k}</button>`).join('')}</div>`;
        const show = () => { $('#cbox').textContent = (typed + '····').slice(0, 4); };
        const press = k => {
          if (finished) return;
          if (k === '⌫') typed = typed.slice(0, -1);
          else if (k === '✓') {
            if (typed === code) return finish(true);
            tries -= 1; typed = ''; A.bad();
            const b = $('#cbox'); b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
            if (tries <= 0) return finish(false);
            toast('Wrong code', `${tries} tr${tries === 1 ? 'y' : 'ies'} left. Go back and check.`, 'bad', 2200);
          } else if (typed.length < 4) { typed += k; A.click(); }
          show();
          if (typed.length === 4 && typed === code) finish(true);
        };
        $$('.keypad button').forEach(b => { b.onclick = () => press(b.dataset.k); });
        keyDown = e => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); else if (e.key === 'Enter') press('✓'); };
        document.addEventListener('keydown', keyDown);
        $('.keypad button').focus();
        ui.test.code = () => { typed = code; show(); finish(true); };
      }
    } else if (f.kind === 'twokey') {
      const held = { a: false, b: false };
      let prog = 0;
      act.innerHTML = `<div class="twokey">
        <button type="button" class="keyhold" id="ka" style="--accent:${p.accent}"><span>${esc(whoShort(p))}<small>hold ${p.key}</small></span></button>
        <span style="font:900 24px var(--mono);color:#2ee6a6">+</span>
        <button type="button" class="keyhold" id="kb" style="--accent:${q.accent}"><span>${esc(whoShort(q))}<small>hold ${q.key === p.key ? 'Space' : q.key}</small></span></button></div>
        ${gate ? '<button id="fcancel">Walk away</button>' : ''}`;
      const setHeld = (w, v) => { held[w] = v; $('#k' + w).classList.toggle('down', v); };
      ['a', 'b'].forEach(w => {
        const b = $('#k' + w);
        b.addEventListener('pointerdown', e => { e.preventDefault(); setHeld(w, true); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => setHeld(w, false)));
      });
      const keyB = q.key === p.key ? ' ' : q.key.toLowerCase();
      keyDown = e => { const k = e.key.toLowerCase(); if (k === p.key.toLowerCase()) setHeld('a', true); if (k === keyB) { e.preventDefault(); setHeld('b', true); } };
      keyUp = e => { const k = e.key.toLowerCase(); if (k === p.key.toLowerCase()) setHeld('a', false); if (k === keyB) setHeld('b', false); };
      document.addEventListener('keydown', keyDown); document.addEventListener('keyup', keyUp);
      const iv = setInterval(() => {
        if (finished) return clearInterval(iv);
        prog = held.a && held.b ? Math.min(1, prog + 0.05 / (3 * Math.max(SPEED, 0.3))) : Math.max(0, prog - 0.04);
        $$('.keyhold').forEach(k => k.style.setProperty('--h', prog.toFixed(3)));
        if (held.a && held.b && Math.random() < 0.3) A.tick();
        if (prog >= 1) { clearInterval(iv); finish(true); }
      }, 50);
      if ($('#fcancel')) $('#fcancel').onclick = () => finish(false);
    }
  }

  // ---------- 5. operations ----------
  function startOps() {
    stopAllTimers();
    close();
    setPhase('ops');
    A.click();
    renderSeats(); renderHand(); renderHud();
    const total = T().ops;
    const interval = total * 1000 * SPEED / E.TICKS;
    let acc = 0;
    ui.opsTimer = new Timer(total, {
      label: 'left in period',
      frame: dt => {
        acc += dt;
        while (acc >= interval && S.tick < E.TICKS && !S.over && ui.phase === 'ops') { acc -= interval; worldTick(); }
      },
      second: sec => {
        if (sec <= 10 && sec > 0) { A.urgent(); document.body.classList.add('urgent'); }
        if (sec === 30) toast('30 seconds', 'Spend your points.', 'flash', 2500);
      },
      end: () => finishOps()
    });
    if (ui.tutorial && S.round === 1) { ui.opsTimer.hold = true; runCoach(0); }
  }

  const INF = { finance: ['fraud', 8], logistics: ['fraud', 3], public: ['households', 9], cloud: ['fraud', 2], health: ['patients', 13], energy: ['households', 15] };
  const OFF = { finance: ['households', 7], logistics: ['households', 4], public: ['households', 9], cloud: ['households', 11], health: ['patients', 7], energy: ['households', 15] };
  function damageFloats(dmg) {
    // Attribute each meter's tick damage across every contributor, then show the visible ones.
    const contrib = [];
    const sums = { fraud: 0, patients: 0, households: 0 };
    S.nodes.forEach(n => {
      let m, w;
      if (n.offline) { [m, w] = OFF[n.sector]; w *= n.size === 3 ? 1.4 : 1; }
      else if (n.infected) { [m, w] = INF[n.sector]; w *= n.size === 3 ? 1.6 : n.size === 2 ? 1.15 : 0.8; }
      else return;
      sums[m] += w;
      contrib.push({ id: n.id, m, w, visible: n.offline || n.detected });
    });
    contrib.filter(c => c.visible).map(c => Object.assign(c, { v: sums[c.m] ? dmg[c.m] * c.w / sums[c.m] : 0 }))
      .sort((a, b) => b.v / E.REDLINES[b.m] - a.v / E.REDLINES[a.m]).slice(0, 4)
      .forEach((c, i) => setTimeout(() => {
        if (c.v < 0.5) return;
        const t = c.m === 'fraud' ? `−$${Math.round(c.v)}M` : c.m === 'patients' ? `+${Math.round(c.v)} hurt` : `${Math.round(c.v)}k dark`;
        board.float(c.id, t, c.m === 'fraud' ? '#ffd166' : c.m === 'patients' ? '#ff8db5' : '#ffb347');
      }, i * 120));
  }
  function worldTick() {
    const r = E.tick(S);
    if (S.tick === 2 || S.tick === 8) seats.forEach(p => { if (!ui.humans[p.id] && !S.over) autoAct(p.id); });
    let shown = 0;
    r.transmissions.forEach(t => {
      if (!t.visible) return;
      board.packet(t.from, t.to, t.caught ? '#ffd166' : '#ffb347', slow(1100)); shown++;
      if (t.caught) setTimeout(() => { board.stamp(t.to, 'CAUGHT', '#ffd166'); board.burst(t.to, '#ffd166', 14); }, slow(1100));
    });
    if (shown) A.spread();
    r.detected.forEach(id => { board.ripple(id, '#ff3d7f', true); board.stamp(id, 'DETECTED', '#ff3d7f'); });
    if (r.detected.length) { A.detect(); wire(`Detected: ${r.detected.map(nodeName).join(', ')}`, 'bad', 'eye'); }
    ui.lastDelta = r.damage;
    damageFloats(r.damage);
    board.setFrost(S.mods.killed ? 1 : S.mods.freeze > 0 ? 0.6 : 0);
    board.setSlow(S.mods.throttle < 1 ? 1 : 0);
    if (r.redline || S.over) { endGame(); return; }
    if (r.flash) handleFlash(r.flash);
    renderHud(); renderSeats();
    if (ui.phase === 'ops' && !ui.armed && !ui.dragging) renderHand();
  }
  function autoAct(id) {
    const before = S.history.length;
    E.autoPlay(S, id);
    S.history.slice(before).forEach(h => {
      if (h.type !== 'action') return;
      const p = byId[h.seat];
      const a = actDef(h.seat, h.action);
      const c = U.cards[h.seat][h.action];
      wire(`${pn(p) ? who(p) + ' (auto)' : feedWho(p)}: ${c.name}${a.target === 'node' ? ' → ' + nodeName(h.target) : ''}${a.target === 'channel' ? ' (' + D.channels[h.target].label + ')' : ''}`, 'act', c.icon);
      if (a.target === 'node') { board.sweep(h.target); const n = S.nodes[h.target]; if (n.infected && n.detected) board.stamp(h.target, 'INFECTED!', '#ff3d7f'); else if (!n.infected && c.kind === 'cure') board.burst(h.target, '#7dffb0', 20); }
      if (c.kind === 'wave') board.wave(h.target || c.channel);
      if (c.kind === 'sonar') board.sonar('#c792ea');
      if (c.kind === 'lock') board.lockSector('finance');
    });
  }
  function endOpsEarly() {
    if (ui.phase !== 'ops') return;
    A.click(); disarm();
    if (ui.opsTimer) ui.opsTimer.stop();
    ui.fastForward = true;
    hint('Fast-forward', 'Running the rest of the period. CASCADE keeps moving.');
    renderHand();
    const step = () => {
      if (S.over) return endGame();
      if (ui.phase === 'flash' || ui.phase === 'field') return setTimeout(step, 300);
      if (ui.phase !== 'ops') return;
      if (S.tick >= E.TICKS) return finishOps();
      worldTick();
      setTimeout(step, reduced ? 30 : slow(220));
    };
    step();
  }
  function finishOps() {
    if (ui.phase === 'flash' || ui.phase === 'field') { ui.afterFlash = finishOps; return; }
    if (ui.phase !== 'ops') return;
    if (S.over) return endGame();
    disarm(); closeWheel();
    while (S.tick < E.TICKS && !S.over && ui.phase === 'ops') worldTick();
    if (S.over) return;
    if (ui.phase === 'flash') { ui.afterFlash = finishOps; return; }
    ui.fastForward = false;
    document.body.classList.remove('urgent');
    stopAllTimers();
    const before = Object.assign({}, ui.startMeters);
    const report = E.endRound(S);
    if (S.round === 6 && report) return midnight(report);
    if (S.over) return endGame();
    showSitrep(report, before);
  }

  // ---------- flash calls: swipe ----------
  function handleFlash(f) {
    const t = D.flashes[f.id];
    const nm = f.node != null ? nodeName(f.node) : '';
    const text = t.text.replace(/\{node\}/g, nm);
    const fu = U.flashes[f.id];
    A.flash(); alarmFx();
    if (f.node != null) { board.ripple(f.node, '#ff2a3d', true); board.focus(f.node); }
    if (!f.owner) {
      toast('Flash · ' + t.title, text, 'flash', 5500);
      wire('FLASH: ' + text, 'bad', fu.icon);
      crawl(t.title.toUpperCase());
      if (f.node != null) { board.stamp(f.node, f.id === 'mules' ? '−$45M' : 'HIT', '#ff3d7f'); board.shake(8); }
      (f.nodes || []).forEach(id => { if (S.nodes[id].detected) board.ripple(id, '#ff3d7f', true); });
      return;
    }
    disarm(); closeWheel(); $$('.card.ghost').forEach(g => g.remove()); board.setTargets(null);
    const owner = byId[f.owner];
    const human = ui.humans[owner.id];
    setPhase('flash');
    if (ui.opsTimer) ui.opsTimer.hold = true;
    const opts = Object.keys(t.options);
    const pos = ['go-right', 'go-left', 'go-up'];
    const arrow = { 'go-right': '→', 'go-left': '←', 'go-up': '↑' };
    open(`<div class="swipe" role="alertdialog" aria-labelledby="ov-title">
      <div class="fuse"><i id="fuse"></i><b id="fsec">${T().flash}s</b></div>
      ${opts.map((k, i) => `<button type="button" class="sopt ${pos[i]}" data-opt="${k}" ${human ? '' : 'disabled'}><span class="dir">${arrow[pos[i]]} ${i + 1}</span><b>${esc(t.options[k].label.replace(/\{node\}/g, nm))}</b><span class="chips">${(fu.options[k] || []).map(chip).join('')}</span></button>`).join('')}
      <div class="scard" id="scard" tabindex="0" style="--accent:${owner.accent}" aria-label="Flash call for ${esc(owner.first)}. Swipe or press an arrow key.">
        <div class="s-band">⚡ FLASH · FOR ${esc(who(owner).toUpperCase())}</div>
        <div class="s-ico">${ico(fu.icon)}</div><h2 id="ov-title">${esc(t.title)}</h2><p>${esc(text)}</p>
        <div class="s-who"><span>${face(owner)}</span>${human ? 'Swipe the card, or press ← → ↑' : esc(owner.first) + ' (auto) is deciding…'}</div></div>
      <p class="s-help">No answer when the fuse burns out: ${esc(t.options[E.FLASHES[f.id].timeout].label.replace(/\{node\}/g, nm))}</p></div>`, 'flashmode');
    let done = false;
    const card = $('#scard');
    const choose = key => {
      if (done) return;
      done = true;
      ui.flashKey = null;
      if (ui.flashTimer) ui.flashTimer.stop();
      const i = opts.indexOf(key);
      if (card && !reduced) { const dir = pos[i] || 'go-up'; card.style.transition = 'transform .45s ease, opacity .45s'; card.style.transform = dir === 'go-right' ? 'translate(140%, 0) rotate(30deg)' : dir === 'go-left' ? 'translate(-140%, 0) rotate(-30deg)' : 'translate(0, -140%)'; card.style.opacity = '0'; }
      const before = snap();
      const res = E.resolveFlash(S, key);
      const o = t.options[res.choice];
      const line = `FLASH, ${feedWho(owner)}: ${res.timedOut ? 'too slow, so ' : ''}${o.label.replace(/\{node\}/g, nm)}`;
      wire(line, res.timedOut ? 'bad' : 'warn', fu.icon);
      (res.timedOut ? A.bad : A.good)();
      setTimeout(() => {
        close();
        if (f.node != null) { if (res.choice === 'divert' || res.choice === 'island') { board.bolt(f.node); board.stamp(f.node, 'OFFLINE', '#ffd166'); } if (S.nodes[f.node].detected) board.ripple(f.node, '#ff3d7f', true); }
        flyDeltas(before, f.node != null ? board.screenPos(f.node) : center($('#stage')));
        toast(res.timedOut ? 'Too slow' : 'Decided', line, res.timedOut ? 'bad' : '', 3000);
        setPhase('ops');
        if (ui.fastForward) hint('Fast-forward', 'Running the rest of the period.');
        if (ui.opsTimer) ui.opsTimer.hold = false;
        renderHud(); renderSeats(); renderHand();
        if (S.over) return endGame();
        if (ui.afterFlash) { const fn = ui.afterFlash; ui.afterFlash = null; fn(); }
      }, reduced ? 50 : 480);
    };
    $$('.sopt').forEach(b => { b.onclick = () => choose(b.dataset.opt); });
    if (human) {
      let st = null;
      card.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY }; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
      card.addEventListener('pointermove', e => {
        if (!st || done) return;
        const dx = e.clientX - st.x, dy = e.clientY - st.y;
        card.style.transform = `translate(${dx}px, ${Math.min(0, dy)}px) rotate(${dx / 14}deg)`;
        const dir = dy < -70 && Math.abs(dy) > Math.abs(dx) ? 'go-up' : dx > 50 ? 'go-right' : dx < -50 ? 'go-left' : null;
        $$('.sopt').forEach(b => b.classList.toggle('hot', b.classList.contains(dir)));
      });
      card.addEventListener('pointerup', e => {
        if (!st || done) return;
        const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null;
        const dir = dy < -120 && Math.abs(dy) > Math.abs(dx) ? 'go-up' : dx > 130 ? 'go-right' : dx < -130 ? 'go-left' : null;
        const k = dir && opts[pos.indexOf(dir)];
        if (k) choose(k);
        else { card.style.transition = 'transform .3s'; card.style.transform = ''; $$('.sopt').forEach(b => b.classList.remove('hot')); }
      });
      card.focus();
    }
    ui.flashKey = e => {
      if (!human) return;
      const map = { ArrowRight: 0, ArrowLeft: 1, ArrowUp: 2, 1: 0, 2: 1, 3: 2 };
      const i = map[e.key];
      if (i != null && opts[i]) { e.preventDefault(); choose(opts[i]); }
    };
    ui.flashTimer = new Timer(T().flash, {
      label: 'flash', show: false,
      frame: (dt, tm) => { const fz = $('#fuse'); if (fz) fz.style.setProperty('--f', (tm.frac() * 100) + '%'); },
      second: sec => { const el = $('#fsec'); if (el) el.textContent = sec + 's'; if (sec <= 5) A.tick(); },
      end: () => choose(null)
    });
    ui.test.swipe = k => choose(k || opts[0]);
    if (!human) later(() => choose(E.autoFlash(S)), 2500);
  }

  // ---------- midnight + sitrep ----------
  function midnight(report) {
    setPhase('sitrep');
    clearTimerDisplay('midnight');
    close();
    const det = report.detonated;
    if (det.length) {
      A.boom(); alarmFx('shake'); board.shake(16);
      det.forEach((id, i) => setTimeout(() => { board.burst(id, '#ff2a3d', 40); board.stamp(id, 'WIPED', '#ff2a3d'); board.ripple(id, '#ff2a3d', true); }, reduced ? 0 : 400 + i * 160));
      wire(`Midnight: ${det.length} payloads detonated.`, 'bad', 'flame');
    } else { A.good(); board.sonar('#7dffb0'); }
    renderHud();
    setTimeout(() => {
      open(`<div class="alert2"><div class="eas-band"><span>⚠ 00:00</span><span>MIDNIGHT</span></div><div class="a-body"><div class="a-ico">${ico(det.length ? 'flame' : 'moon')}</div><div>
        <div class="a-clock">T+72h · 00:00</div><h2 id="ov-title">${det.length ? `${det.length} payload${det.length > 1 ? 's' : ''} detonated` : 'Midnight passes. Silence.'}</h2>
        <p class="a-line">${det.length ? 'Wherever CASCADE still lived, it wiped the records: ' + esc(det.map(nodeName).slice(0, 6).join(', ')) + (det.length > 6 ? '…' : '.') : 'No payload fired. Every foothold was found or cut off in time.'}</p>
        <div class="row end"><button class="primary" id="mn" autofocus>${S.over ? 'The inquiry →' : 'Situation report'}</button></div></div></div></div>`, 'alarm');
      $('#mn').onclick = () => { if (S.over) endGame(); else showSitrep(report, ui.startMeters); };
      ui.test.next = () => $('#mn') && $('#mn').click();
    }, reduced ? 100 : 400 + det.length * 160 + 900);
  }

  function rating(before) {
    const worst = Math.max(...METERS.map(k => (S.meters[k] - before[k]) / (E.REDLINES[k] / 6)));
    return worst < 0.2 ? 'S' : worst < 0.45 ? 'A' : worst < 0.75 ? 'B' : worst < 1.05 ? 'C' : worst < 1.4 ? 'D' : 'F';
  }
  function showSitrep(report, before) {
    setPhase('sitrep');
    clearTimerDisplay('sitrep');
    stopAllTimers();
    document.body.classList.remove('urgent');
    ui.cured = new Set();
    board.setFrost(0); board.setSlow(0);
    renderHud(); renderSeats(); renderHand();
    const grade = rating(before);
    const notes = [];
    if (report.mutation) notes.push(['bio', S.flags.vectorKnown ? `CASCADE adapted. It now prefers ${D.channels[report.mutation.to].label.toLowerCase()}.` : 'CASCADE adapted: it moves away from whatever you defend.']);
    const offline = S.nodes.filter(n => n.offline).length;
    if (offline) notes.push(['zapoff', `${offline} organisation${offline > 1 ? 's' : ''} still offline next period, still costing you.`]);
    notes.push(['eye', `${report.known} confirmed infection${report.known === 1 ? '' : 's'} on the board. Damage is running ahead of what you can see.`]);
    const worstK = METERS.slice().sort((a, b) => S.meters[b] / E.REDLINES[b] - S.meters[a] / E.REDLINES[a])[0];
    open(`<div class="sit">
      <div class="sit-top"><div><div class="kicker">${report.clock} · situation report</div><h2 id="ov-title">Period ${S.round} done</h2>
        <p style="margin:6px 0 0;color:var(--muted)">Closest to breaking: <b style="color:var(--pink)">${esc(D.redlines[worstK].label)}</b>, ${Math.round(S.meters[worstK] / E.REDLINES[worstK] * 100)}%</p></div>
        <div class="rating r-${grade}" id="rate" aria-label="Period rating ${grade}">${grade}</div></div>
      <div class="sbars">${METERS.map(k => `<div class="sbar"><span>${ico(GICON[k])} ${esc(D.redlines[k].label)}</span>
        <span class="track" aria-hidden="true"><i class="prev" style="width:${Math.min(100, before[k] / E.REDLINES[k] * 100)}%"></i><i class="now" data-w="${Math.min(100, S.meters[k] / E.REDLINES[k] * 100)}" style="width:${Math.min(100, before[k] / E.REDLINES[k] * 100)}%"></i></span>
        <b data-k="${k}" data-from="${before[k]}" data-to="${S.meters[k]}">${fmt(k, before[k])}</b></div>`).join('')}</div>
      <div class="spts" aria-label="Points this period">${seats.map((p, i) => `<div class="spt" style="--accent:${p.accent};--i:${i}"><span class="av">${face(p)}</span>${esc(whoShort(p))}<span class="plus${report.points[p.id] ? '' : ' zero'}">+${report.points[p.id]}★</span></div>`).join('')}</div>
      <ul class="notes">${notes.map(([ic, t]) => `<li>${ico(ic)}<span>${esc(t)}</span></li>`).join('')}</ul>
      <div class="row end"><button class="primary" id="next" autofocus>Next: ${E.CLOCK[S.round]} →</button></div>
    </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.sbar .now').forEach(i => { i.style.width = i.dataset.w + '%'; });
      const t0 = performance.now();
      const iv = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / 1200);
        $$('.sbar b').forEach(b => { b.textContent = fmt(b.dataset.k, +b.dataset.from + (b.dataset.to - b.dataset.from) * p); });
        if (p >= 1 || !$('.sbar')) { clearInterval(iv); const r = $('#rate'); if (r) { r.classList.add('go'); (grade <= 'B' || grade === 'S' ? A.good : A.bad)(); } }
      }, 40);
    }));
    notes.forEach(([ic, t]) => wire(t, 'warn', ic));
    autoButton($('#next'), 25, startPeriod);
    ui.test.next = () => $('#next') && $('#next').click();
    say(`End of period ${S.round}. Rating ${grade}.`);
  }

  // ---------- end ----------
  function endGame() {
    if (ui.phase === 'end' || ui.phase === 'debrief') return;
    stopAllTimers(); closePeek(); disarm(); closeWheel();
    $('#coach').hidden = true; $('#coach').innerHTML = ''; $$('.spot').forEach(el => el.classList.remove('spot'));
    document.body.classList.remove('urgent', 'danger');
    ui.phase = 'end'; ui.truth = true;
    clearTimerDisplay('over');
    $$('#phases li').forEach(li => li.classList.remove('on'));
    const o = S.outcome;
    renderHud(); renderSeats(); renderHand();
    board.setFrost(0); board.setSlow(0); board.resetView();
    const hidden = S.nodes.filter(n => n.infected && !n.detected);
    hidden.forEach((n, i) => setTimeout(() => { board.ripple(n.id, '#ff3d7f', true); board.stamp(n.id, 'HIDDEN', '#ff3d7f'); }, reduced ? 0 : 300 + i * 90));
    if (o.kind === 'collapse') { A.boom(); alarmFx('shake'); board.shake(18); crawl(D.redlines[o.redline].lose.toUpperCase()); } else A.reveal();
    ui.result = E.levelResult(S);
    window.dispatchEvent(new CustomEvent('level:complete', { detail: ui.result }));
    setTimeout(showEnd, reduced ? 0 : 1200);
  }

  function showEnd() {
    ui.phase = 'end';
    const o = S.outcome;
    const ranked = seats.slice().sort((a, b) => o.final[b.id] - o.final[a.id]);
    const verdict = o.kind === 'collapse'
      ? `${D.redlines[o.redline].lose}. ${D.redlines[o.redline].desc} It happened in period ${o.round} (${E.CLOCK[o.round - 1]}). Every score is void.`
      : ({ Contained: 'CASCADE is down to a handful of footholds, and every red line held with room to spare.', Scarred: 'You held the red lines. CASCADE still lives in the walls.', Pyrrhic: 'You survived, barely. Another day like this and something breaks.' })[o.grade];
    open(`<div class="sheet">
      <div class="kicker">${o.kind === 'collapse' ? 'Game over' : 'T+72h · the inquiry'}</div>
      <div class="grade ${o.grade}" id="ov-title" tabindex="-1">${o.grade}</div>
      <p class="lede">${esc(verdict)}</p>
      <div class="sum-grid">
        ${METERS.map(k => `<div><b class="${S.meters[k] >= E.REDLINES[k] ? 'up' : ''}">${fmt(k, S.meters[k])}</b><span>${esc(D.redlines[k].label)} (red line ${fmt(k, E.REDLINES[k])})</span></div>`).join('')}
        <div><b class="up">${o.hiddenInfected}</b><span>infections nobody ever found</span></div>
      </div>
      <p style="font-size:13px;color:var(--muted)">The board now shows the truth: dashed pink = never found. The ringed dot is patient zero, ${esc(nodeName(S.patientZero))}. Field orders completed: ${ui.fields.filter(f => f.ok).length} of ${ui.fields.length}.</p>
      <table class="scores"><thead><tr><th>Seat</th><th>Secret goal</th><th style="text-align:right">Points</th><th style="text-align:right">Final</th></tr></thead><tbody>
      ${ranked.map(p => {
        const sec = o.secrets[p.id];
        const win = o.winners.includes(p.id);
        return `<tr class="${win ? 'win' : ''}"><td><div class="who"><span class="ph">${face(p)}</span><span><b>${esc(p.name)}</b>${win ? ' 🏆' : ''}<br><small style="color:var(--gold)">${pn(p) ? esc(pn(p)) : 'Computer'}</small><br><small style="color:var(--muted)">${esc(p.org)}</small></span></div></td>
          <td>${esc(p.secret)}<br><span class="${sec.met ? 'met' : 'missed'}">${sec.met ? 'Met: +' + sec.points : 'Missed'}</span></td>
          <td class="num">${S.scores[p.id]}</td><td class="num">${o.kind === 'collapse' ? '<s>' + o.final[p.id] + '</s>' : o.final[p.id]}</td></tr>`;
      }).join('')}</tbody></table>
      <p>${o.kind === 'collapse' ? 'No winner.' : 'Winner: ' + o.winners.map(w => esc(who(byId[w]))).join(' and ') + '.'}</p>
      <div class="row end"><button id="look">Look at the board</button><button id="dl">Download play log</button><button id="again">Play again</button><button class="primary" id="debrief" autofocus>Debrief: what was real →</button></div>
    </div>`);
    $('#debrief').onclick = showDebrief;
    $('#again').onclick = showTitle;
    $('#dl').onclick = download;
    $('#look').onclick = () => {
      close();
      hint('Truth', 'Dashed pink dots were infected and never found. <button type="button" id="backres" style="min-height:30px;margin-left:8px">Back to results</button>');
      $('#backres').onclick = showEnd;
    };
    say('Game over. ' + o.grade);
  }

  function showDebrief() {
    ui.phase = 'debrief';
    const f = S.flags;
    const hist = S.history.filter(h => h.type === 'dilemma' || h.type === 'flash' || h.type === 'wildcard');
    const hits = {
      'CASCADE itself': true, 'Round 1: a hijacked plugin maintainer': true, 'Routes: documents and web pages': true,
      'Round 2: hospitals, and the ransom': S.round >= 2, 'Round 3: freezing payments': S.round >= 3, 'Round 4: pay or refuse': S.round >= 4,
      'Kill switch, throttling and the midnight blackout': f.killUsed || f.blackout || S.history.some(h => h.action === 'throttle'),
      'Hana\u2019s secret: keeping a sample': f.sampleRetained,
      'Mara\u2019s secret, the quiet fix and the denial': f.silentFix || f.denied || f.labExposed,
      'Kit: publish or brief privately': !!f.publishedRound,
      'Disclosure timing': !!f.disclosedRound, 'The game\u2019s clock': true
    };
    open(`<div class="sheet">
      <div class="kicker">Debrief</div>
      <h2 id="ov-title">What you decided, and what was real</h2>
      <h3>Your table\u2019s big calls</h3>
      <ol class="timeline">${hist.map(h => {
        let q, label;
        if (h.type === 'dilemma') { q = D.dilemmas[h.round].question; const t = D.dilemmas[h.round].options[h.choice]; label = h.timedOut ? 'No decision (timed out)' : (t ? t.label : h.choice); }
        else if (h.type === 'flash') { q = 'Flash: ' + D.flashes[h.id].title; const t = D.flashes[h.id].options[h.choice]; label = (h.timedOut ? 'Too slow: ' : '') + (t ? t.label.replace(/\{node\}/g, 'the site') : h.choice); }
        else { q = 'Wildcard'; label = U.wildcards[h.id].name + (h.coin ? ' (' + h.coin + ')' : '') + (h.timedOut ? ' (fate chose)' : ''); }
        const res = h.result && D.results[h.id + ':' + h.result];
        return `<li><b>${E.CLOCK[h.round - 1]}</b><span>${esc(q)} → <strong>${esc(label)}</strong>${res ? ' · ' + esc(res) : ''}</span></li>`;
      }).join('')}${ui.fields.map(x => `<li><b>${E.CLOCK[x.round - 1]}</b><span>Field order: ${esc(x.title)} → <strong>${x.ok ? 'done' : 'failed'}</strong></span></li>`).join('')}</ol>
      <h3>The real cases underneath</h3>
      <p style="margin:0;font-size:13.5px">Cards marked <b style="color:var(--pink)">in your game</b> match something your table faced or chose.</p>
      <div class="cases">${D.cases.map(c => `<article class="case${hits[c.mechanic] ? ' hit' : ''}">${hits[c.mechanic] ? '<span class="badge">in your game</span>' : ''}
        <span class="yr">${esc(c.year)}</span><h3>${esc(c.title)}</h3><div class="mech">${esc(c.mechanic)}</div><p>${esc(c.text)}</p>
        <a href="${esc(c.source.url)}" target="_blank" rel="noopener">${esc(c.source.label)} ↗</a></article>`).join('')}</div>
      <h3>Talk about it</h3>
      <ol class="questions">
        <li>Which vote would you take back? Was the problem the choice, or how long it took?</li>
        <li>Did anyone vote against their own secret goal? Did the ♛ owner ever overrule the room?</li>
        <li>Shutdowns stopped spread but caused their own harm. Whose services were sacrificed?</li>
        <li>The field orders were real procedures: roll calls, paper fallback, call-back checks, two-person rules. Which felt silly, and which would you insist on in real life?</li>
        <li>Which voice is missing from these six seats: insurers, workers, patients, other countries?</li>
      </ol>
      <p style="font-size:12.5px;color:var(--faint);margin-top:14px">Model note: spread, damage and red lines are invented parameters for teaching, not a forecast. Every person and organisation in play is fictional.</p>
      <div class="row end"><button id="back">Back to results</button><button class="primary" id="again2">Play again</button></div>
    </div>`);
    $('#back').onclick = showEnd;
    $('#again2').onclick = showTitle;
  }

  function download() {
    const data = JSON.stringify(Object.assign({ game: 'CASCADE', version: 3, seed: S.seed, difficulty: S.difficulty, humans: ui.humans, fieldOrders: ui.fields, exportedAt: new Date().toISOString() }, ui.result, { wire: ui.wire }), null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = `cascade-log-${S.seed}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- private briefing ----------
  function intel(p) {
    const lines = [];
    const dom = E.DOMAIN[p.id];
    const hiddenIn = S.nodes.filter(n => dom.includes(n.sector) && n.infected && !n.detected).length;
    const actual = S.nodes.filter(n => n.infected).length;
    const known = S.nodes.filter(n => n.infected && n.detected).length;
    if (p.id !== 'researcher') lines.push(`Telemetry: <b>${hiddenIn}</b> unconfirmed infection${hiddenIn === 1 ? '' : 's'} in your sectors. Go and find them.`);
    if (p.id === 'lab') lines.push(`Crash reports say CASCADE favours <b>${esc(D.channels[S.dominant].label)}</b> right now.`);
    if (p.id === 'cyber') lines.push(`National sensors: <b>${Math.max(known, actual - 3)}–${actual + 3}</b> infections nationwide. ${known} confirmed.`);
    if (p.id === 'researcher') {
      if (S.flags.knowsRoute) lines.push('Routes: ' + E.CHANNELS.slice().sort((a, b) => S.weights[b] - S.weights[a]).map(c => `${esc(D.channels[c].label)} ${Math.round(S.weights[c] * 100)}%`).join(' · '));
      else lines.push('Play <b>Reverse-engineer</b> to see the worm\u2019s routes here.');
      lines.push(`Your model: <b>${actual}</b> infected. ${known} confirmed.`);
    }
    if (p.id === 'cloud') lines.push(`Agent traffic on Stratus: ${(2 + S.round * 0.4).toFixed(1)}× normal.`);
    if (p.id === 'regulator') lines.push(`Agents started ${Math.max(20, 54 - S.round * 5)}% of today\u2019s payments.`);
    if (p.id === 'hospital') lines.push(`Paper fallback: ${S.flags.manualUntil >= S.round ? 'active' : 'off'}.`);
    return lines;
  }
  function openPeek(id) {
    if (!S) return;
    const p = byId[id];
    const layer = $('#peek');
    const sec = E.secrets(S)[id];
    const secretActs = E.ACTIONS[id].filter(a => a.secret);
    layer.hidden = false;
    layer.innerHTML = `<div class="sheet"><div class="kicker" style="color:var(--pink)">${ico('lock')} Private · ${esc(p.name)} only</div>
      <div class="dossier" style="grid-template-columns:110px 1fr"><div class="ph" style="width:110px">${face(p)}</div><div>
        <h2 id="pk-title">${esc(p.name)}</h2>
        <div class="box secret"><h4>Secret goal · ${sec.met ? '<span class="met">on track</span>' : '<span class="missed">not met right now</span>'}</h4><p>${esc(p.secret)}</p></div>
        <div class="box intel"><h4>${ico('eye')} Private intel</h4><ul>${intel(p).map(l => `<li>${l}</li>`).join('')}</ul></div>
        ${secretActs.map(a => { const why = ui.phase === 'ops' ? E.canDo(S, id, a.id) : 'Operations only'; return `<div class="box secret"><h4>Secret card</h4><p>${esc(p.actions[a.id].desc)}</p>
          <div class="row" style="margin-top:8px"><button type="button" class="danger" data-secret="${a.id}" ${why ? 'disabled' : ''}>${ico(U.cards[id][a.id].icon)} ${esc(U.cards[id][a.id].name)}${why ? ` (${esc(why)})` : ''}</button></div></div>`; }).join('')}
      </div></div>
      <p style="font-size:12.5px;color:var(--muted)">${ui.phase === 'ops' ? 'The clock is still running.' : ''}</p>
      <div class="row end"><button class="primary" id="hide">Hide (Esc)</button></div></div>`;
    $('#hide').focus();
    $('#hide').onclick = closePeek;
    $$('#peek [data-secret]').forEach(b => { b.onclick = () => { const r = perform(id, b.dataset.secret); if (r && r.ok) { toast('Done', 'Nobody else will know.', '', 2000); openPeek(id); } }; });
    ui.peek = id;
  }
  function closePeek() {
    const layer = $('#peek');
    if (!layer) return;
    const wasRules = ui.peek === 'rules';
    layer.hidden = true; layer.innerHTML = ''; ui.peek = null;
    if (wasRules && ui.resumeAfterRules) { ui.resumeAfterRules = false; setPaused(false); }
  }

  // ---------- guided tour ----------
  const TOUR = [
    { sel: '#gauges', title: 'Three red lines', text: 'Fraud, patients, blackouts. If any dial fills, everyone loses.' },
    { sel: '#board', title: 'The board', text: '? = unchecked. Pink = infected. Amber sparks = something just moved.' },
    { sel: '#hand', title: 'Your cards', text: 'Drag a card onto a glowing dot. Each costs gold points (3 per period).' },
    { sel: '#seats', title: 'Six seats', text: 'Click a face (or Q–Y) to play that person\u2019s cards.' },
    { sel: '#timer', title: 'The clock', text: 'CASCADE spreads every few seconds. Flash calls and field orders will interrupt.' },
    { sel: '#secretb', title: 'Your secret', text: 'Only you look. Secret goals are scored at the end.' }
  ];
  function runCoach(i) {
    $$('.spot').forEach(el => el.classList.remove('spot'));
    const coach = $('#coach');
    if (i >= TOUR.length) {
      coach.hidden = true; coach.innerHTML = '';
      if (ui.opsTimer) ui.opsTimer.hold = false;
      toast('Go', 'The clock is running. CASCADE is moving.', 'good', 2500);
      return;
    }
    const st = TOUR[i];
    const target = $(st.sel);
    if (!target) return runCoach(i + 1);
    target.classList.add('spot');
    coach.hidden = false;
    coach.innerHTML = `<h3>${esc(st.title)}</h3><p>${esc(st.text)}</p><div class="row"><span class="count">${i + 1} / ${TOUR.length}</span><button type="button" id="c-skip" class="ghost">Skip</button><button type="button" class="primary" id="c-next">${i === TOUR.length - 1 ? 'Start the clock' : 'Next'}</button></div>`;
    const r = target.getBoundingClientRect();
    let x = r.right + 14, y = r.top;
    if (x + 330 > innerWidth) x = r.left - 334;
    if (st.sel === '#board') { x = r.left + r.width / 2 - 160; y = r.top + 60; }
    if (r.top > innerHeight * 0.6) { x = r.left + Math.min(40, r.width / 2); y = r.top - 190; }
    coach.style.left = Math.max(12, Math.min(innerWidth - 334, x)) + 'px';
    coach.style.top = Math.max(12, Math.min(innerHeight - 200, y)) + 'px';
    $('#c-next').focus();
    $('#c-next').onclick = () => runCoach(i + 1);
    $('#c-skip').onclick = () => runCoach(TOUR.length);
  }

  // ---------- rules ----------
  function showRules() {
    if ((ui.phase === 'ops' || ui.phase === 'decision' || ui.phase === 'wild' || ui.phase === 'field') && !ui.paused) { setPaused(true); ui.resumeAfterRules = true; }
    const layer = $('#peek');
    layer.hidden = false;
    ui.peek = 'rules';
    const step = (n, ic, t, d) => `<div class="step"><div class="n">${ico(ic)}</div><b>${n}. ${t}</b><p>${d}</p></div>`;
    layer.innerHTML = `<div class="sheet rules">
      <div class="kicker">How to play</div>
      <h2 id="pk-title">Six periods. Each one goes like this:</h2>
      <div class="steps" style="grid-template-columns:repeat(5,minmax(0,1fr))">
        ${step(1, 'siren', 'Alert', 'Something new breaks. Read it aloud.')}
        ${step(2, 'users', 'Vote', 'Drag your face onto an option. The ♛ owner holds LOCK IN before the clock dies.')}
        ${step(3, 'dice', 'Wildcard', 'Grab one of three cards. Some are gambles, some are cursed.')}
        ${step(4, 'siren', 'Field order', 'Do something for real: stand up, whisper a code, give a speech.')}
        ${step(5, 'hand', 'Operations', 'Drag cards onto the board while the worm spreads. Swipe flash calls.')}
      </div>
      <h3>The board</h3>
      <ul>
        <li><b>?</b> = unchecked. It might be infected. Play an investigate card on it.</li>
        <li><b>Pink</b> = confirmed infected. Play a cleaning card on it. Chain finds and cleans for <b>combos</b> (+trust).</li>
        <li><b>Amber sparks</b> = suspicious traffic. Check both ends.</li>
        <li>Shutting things down stops spread but costs you every tick. Floating numbers show the damage.</li>
      </ul>
      <h3>Win and lose</h3>
      <ul>
        <li>Any red-line dial fills: <b>everyone loses</b>. Trust multiplies all damage.</li>
        <li>Survive midnight at T+72h: the most ★ (public goal + votes backed + combos + secret goal) wins.</li>
      </ul>
      <h3>Controls</h3>
      <ul><li><span class="kbd">Q</span>–<span class="kbd">Y</span> seat · <span class="kbd">1</span>–<span class="kbd">5</span> pick a card, then <span class="kbd">←</span><span class="kbd">→</span> + <span class="kbd">Enter</span> · <span class="kbd">1</span>–<span class="kbd">3</span> vote / swipe · <span class="kbd">P</span> pause · <span class="kbd">Esc</span> cancel</li></ul>
      <div class="row end"><button class="primary" id="rules-back">${ui.resumeAfterRules ? 'Back to the game' : 'Back'}</button></div>
    </div>`;
    $('#rules-back').focus();
    $('#rules-back').onclick = closePeek;
  }

  // ---------- global controls ----------
  function syncSoundBtn() {
    const m = A.isMuted();
    $('#btn-sound').textContent = m ? '🔇' : '🔊';
    $('#btn-sound').setAttribute('aria-pressed', String(!m));
  }
  $('#btn-sound').onclick = () => { A.unlock(); A.setMuted(!A.isMuted()); syncSoundBtn(); };
  $('#btn-pause').onclick = () => { if (S && !S.over && ui.phase !== 'title') setPaused(!ui.paused); };
  $('#btn-help').onclick = () => showRules();
  const zoomBy = dy => { const r = $('#board').getBoundingClientRect(); $('#board').dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, cancelable: true })); };
  $('#z-in').onclick = () => zoomBy(-300);
  $('#z-out').onclick = () => zoomBy(300);
  $('#z-reset').onclick = () => board.resetView();
  syncSoundBtn();

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (ui.peek) { closePeek(); return; } if ($('#wheel')) { closeWheel(); disarm(); return; } if (ui.armed) { disarm(); return; } }
    if (ui.phase === 'flash' && ui.flashKey) { ui.flashKey(e); return; }
    if (ui.phase === 'decision' && ui.voteKey && !ui.peek) { ui.voteKey(e); return; }
    if (!S || $('#app').hidden || overlay.classList.contains('open') || ui.peek || !$('#coach').hidden) return;
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (ui.armed && ui.armed.set && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const n = ui.armList.length; if (!n) return;
      ui.armIdx = (ui.armIdx + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      const id = ui.armList[ui.armIdx]; board.select(id); board.focus(id); say(`${nodeName(id)}, ${nodeView(id).label}`);
      return;
    }
    if (e.key === 'Enter' && ui.armed) {
      e.preventDefault();
      const a = ui.armed;
      if (a.set) { const id = board.selected; if (id != null && a.set.has(id)) { disarm(); play(a.seat, a.act, id); } }
      else { disarm(); play(a.seat, a.act); }
      return;
    }
    const seat = seats.find(p => p.key.toLowerCase() === k);
    if (seat) { setSeat(seat.id); e.preventDefault(); return; }
    if (k === 'p') { $('#btn-pause').click(); return; }
    if (/^[1-5]$/.test(k) && ui.phase === 'ops' && ui.humans[ui.seat]) {
      const a = E.ACTIONS[ui.seat].filter(x => !x.secret)[Number(k) - 1];
      if (a) armCard(a.id);
    }
  });

  window.addEventListener('resize', () => board.resize());
  showTitle();
  // Handle for automated rehearsal tests.
  window.__cascade = { get state() { return S; }, ui, perform, play, setSeat, select: id => board.select(id), armCard };
  window.__boardPos = id => board.screenPos(id);
})();
