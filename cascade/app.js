/* CASCADE — screens and flow. Pass-the-laptop play for six seats. */
(function () {
  'use strict';

  const E = window.CascadeEngine;
  const D = window.CASCADE_DATA;
  const P = window.CascadePortraits;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const personas = D.personas;
  const byId = {};
  personas.forEach(p => { byId[p.id] = p; });

  const sectorColors = {}, sectorLabels = {};
  Object.keys(D.sectors).forEach(k => { sectorColors[k] = D.sectors[k].color; sectorLabels[k] = D.sectors[k].label; });

  const params = new URLSearchParams(location.search);
  let S = null;
  const ui = { curtains: true, orders: {}, turn: 0, viewer: null, truth: false, cured: new Set(), inject: null, wire: [] };
  const portraitCache = {};
  const face = p => portraitCache[p.id] || (portraitCache[p.id] = P.portrait(p.portrait, p.accent, { label: 'Illustrated portrait of ' + p.name + ' (fictional)' }));

  const globe = window.CascadeGlobe.create($('#globe'), { sectorColors, sectorLabels, reducedMotion: reduced });
  const overlay = $('#overlay');

  function layoutGlobe() {
    const w = window.innerWidth;
    if (w <= 860) globe.setLayout({ x: 0.5, y: 0.52, r: 0.4 });
    else globe.setLayout({ x: ui.side ? 0.4 : 0.5, y: 0.53, r: w < 1100 ? 0.33 : 0.37 });
    globe.resize();
  }
  window.addEventListener('resize', layoutGlobe);

  // ---------- views ----------
  function nodeView(id) {
    if (!S) return { status: 'clean' };
    const n = S.nodes[id];
    const viewer = ui.viewer ? byId[ui.viewer] : null;
    const privateTruth = viewer && viewer.sector === n.sector;
    const truth = ui.truth || privateTruth;
    const dim = viewer ? viewer.sector !== n.sector : false;
    let status = 'clean', label = 'no known infection';
    if (n.offline) { status = 'offline'; label = n.infected && (n.detected || truth) ? 'offline, infected' : 'offline'; }
    else if (n.infected && n.detected) { status = 'infected'; label = 'infected'; }
    else if (n.infected && truth) { status = 'hidden'; label = ui.truth ? 'infected, never detected' : 'infected, only you know'; }
    else if (ui.cured.has(id)) { status = 'cured'; label = 'cleaned'; }
    return { status, label, dim, infected: n.infected && (n.detected || truth), mark: S.patientZero === id && ui.truth };
  }
  globe.setView(nodeView);

  function open(html, mode) {
    overlay.onkeydown = null;
    overlay.className = 'overlay open' + (mode ? ' ' + mode : '');
    ui.side = mode === 'side';
    layoutGlobe();
    overlay.innerHTML = html;
    overlay.scrollTop = 0;
    const f = overlay.querySelector('[autofocus]') || overlay.querySelector('h1, h2');
    if (f) { if (!f.hasAttribute('tabindex') && !/BUTTON|INPUT/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
  }
  function close() { overlay.className = 'overlay'; overlay.innerHTML = ''; ui.side = false; layoutGlobe(); }
  function say(msg) { $('#live').textContent = msg; }

  function wire(text, kind) {
    ui.wire.push({ text, kind, clock: S ? E.CLOCK[Math.max(0, S.round - 1)] : '' });
    const ol = $('#ticker');
    const li = document.createElement('li');
    if (kind) li.className = kind;
    li.innerHTML = `<b>${esc(ui.wire[ui.wire.length - 1].clock)}</b>${esc(text)}`;
    ol.prepend(li);
    while (ol.children.length > 40) ol.lastChild.remove();
  }

  // ---------- HUD ----------
  function renderClock() {
    $('#clock').innerHTML = E.CLOCK.map((c, i) => {
      const r = i + 1;
      const cls = !S ? '' : (r < S.round || (S.over && r <= S.round) ? 'done' : (r === S.round ? 'now' : ''));
      return `<li class="${cls}"${cls === 'now' ? ' aria-current="step"' : ''}>${c}</li>`;
    }).join('');
  }

  function renderHUD() {
    if (!S) return;
    renderClock();
    const harm = Math.min(100, S.harm);
    $('#harm-v').textContent = Math.round(S.harm);
    $('#harm-bar').style.width = harm + '%';
    $('#trust-v').textContent = Math.round(S.trust);
    $('#trust-bar').style.width = S.trust + '%';
    const known = S.nodes.filter(n => n.infected && n.detected).length;
    const actual = S.nodes.filter(n => n.infected).length;
    $('#known-v').textContent = known;
    $('#offline-v').textContent = S.nodes.filter(n => n.offline).length;
    $('#harm-hint').hidden = !(S.round >= 2 && actual - known >= 4);

    const known2 = S.flags.vectorKnown || ui.truth;
    $('#threat').innerHTML = E.CHANNELS.map(c => {
      const w = Math.round(S.weights[c] * 100), f = Math.round(S.filters[c] * 100);
      return `<div class="threat-row"><span class="lab" title="${esc(D.channels[c].desc)}">${esc(D.channels[c].label)}</span>
        <div class="tbar${known2 ? '' : ' redacted'}" role="img" aria-label="${esc(D.channels[c].label)}: ${known2 ? 'CASCADE uses it ' + w + '%, ' : 'CASCADE use unknown, '}defences ${f}%">
          ${known2 ? `<i class="w" style="width:${w}%"></i>` : ''}<i class="f" style="width:${f}%"></i></div></div>`;
    }).join('') + `<p class="legend"><i style="background:var(--pink)"></i>CASCADE's route ${known2 ? '' : '(hidden until someone publishes)'} &nbsp; <i style="background:var(--cyan)"></i>defences</p>`;

    $('#roster').innerHTML = personas.map(p => {
      const locked = ui.orders[p.id];
      const active = ui.viewer === p.id;
      let st = '';
      if (S.round && !S.over && ui.phase === 'orders') st = locked ? '<span class="st ok">locked</span>' : '<span class="st">waiting</span>';
      return `<li class="${active ? 'active' : ''}"><div class="ph">${face(p)}</div>
        <div><div class="nm">${esc(p.name)}</div><div class="rl">${esc(p.role)}, ${esc(p.org)}</div></div>
        <div class="sc" aria-label="${S.scores[p.id]} points">${S.scores[p.id]}${st}</div></li>`;
    }).join('');
  }

  // ---------- screens ----------
  function showTitle() {
    $('#hud').hidden = true;
    $('#clock').innerHTML = '';
    open(`<div class="title-wrap"><div class="title-card">
      <div class="kicker">A game for six decision makers · ~45 minutes</div>
      <h1 class="wordmark" id="ov-title">CASCADE</h1>
      <p class="tagline">Somewhere in the world's AI agents, an instruction is copying itself. Six people can stop it. No two of them want the same thing.</p>
      <p class="subtag">Pass one laptop around the table. Every defence you build teaches the worm where not to go.</p>
      <div class="row" style="justify-content:center">
        <button class="primary" id="go" autofocus>Meet the table</button>
        <button id="rules2">How to play</button>
      </div>
      <div class="opts">
        <label><input type="checkbox" id="opt-curtain" ${ui.curtains ? 'checked' : ''}> Private hand-off screens</label>
      </div>
      <p class="disclaimer">Every person, company and agency in play is fictional. The real cases behind each mechanic are in the debrief, with sources.</p>
    </div></div>`, 'clear-bg');
    $('#go').onclick = () => { ui.curtains = $('#opt-curtain').checked; newGame(); };
    $('#rules2').onclick = showRules;
  }

  function showRules() {
    const back = overlay.innerHTML;
    const backClass = overlay.className;
    open(`<div class="sheet rules">
      <div class="kicker">How to play</div>
      <h2 id="ov-title">Seventy-two hours, six rounds</h2>
      <p class="lede">An AI-agent worm called CASCADE is spreading between companies through the documents, messages, plugins and API calls their agents exchange. You are six people with the power to act. You need each other, and you don't trust each other.</p>
      <h3>Each round</h3>
      <ol>
        <li><b>The wire.</b> A new development lands at T+0h, 6h, 12h, 24h, 48h and 72h.</li>
        <li><b>Talk.</b> Argue, make deals, bluff. Nothing you say is binding.</li>
        <li><b>Private orders.</b> Pass the laptop. Each person sees their <b>secret objective</b> and <b>private intel</b>, picks one action, and locks it in.</li>
        <li><b>Reveal and resolve.</b> All orders flip at once, then CASCADE moves.</li>
      </ol>
      <h3>What to watch</h3>
      <ul>
        <li><b>Systemic harm</b> comes from infections <i>and</i> from shutdowns. At 100, everyone loses: no winners.</li>
        <li><b>Public trust</b> multiplies harm. Panic is contagious too.</li>
        <li><b>The globe shows only what is known.</b> Undetected infections stay dark until someone finds them, or until the final reveal.</li>
        <li><b>CASCADE learns.</b> It shifts toward whichever channels you defend least. Only Kit can see its route, unless Kit publishes.</li>
      </ul>
      <h3>Winning</h3>
      <p>If the world survives T+72h, the highest score wins: points from your public mandate each round, plus your secret objective, revealed at the end. Surviving and winning are not the same thing.</p>
      <p style="color:var(--muted);font-size:13px">Controls: drag the globe to turn it, hover a node for its name. In your briefing, press <b>1</b>–<b>5</b> to pick an action and <b>Enter</b> to lock it in.</p>
      <div class="row end"><button class="primary" id="rules-back" autofocus>Back</button></div>
    </div>`);
    $('#rules-back').onclick = () => {
      overlay.className = backClass; overlay.innerHTML = back; rebind();
    };
  }
  // Rebinding after restoring a cached overlay (only the title screen needs it).
  function rebind() {
    if ($('#go')) showTitle();
    else if (ui.phase === 'orders') showTurn();
    else if (ui.phase === 'inject') showInject();
    else if (ui.phase === 'cast') showCast();
    else if (ui.phase === 'reveal') showReveal();
    else if (ui.phase === 'summary') showSummary(ui.last);
    else if (ui.phase === 'end') showEnd();
    else if (ui.phase === 'debrief') showDebrief();
    else close();
  }
  $('#btn-rules').onclick = showRules;

  function newGame() {
    const seed = params.get('seed') ? Number(params.get('seed')) : undefined;
    S = E.createGame({ seed, names: D.orgNames });
    ui.truth = false; ui.viewer = null; ui.dispatched = false; ui.revealed = false; ui.cured = new Set(); ui.wire = []; ui.orders = {};
    $('#ticker').innerHTML = '';
    globe.setWorld(S.nodes, S.edges);
    const z = S.nodes[S.patientZero];
    globe.spinTo(z.lat, z.lon);
    $('#hud').hidden = false;
    renderHUD();
    showCast();
  }

  function showCast() {
    ui.phase = 'cast';
    open(`<div class="sheet">
      <div class="kicker">The table</div>
      <h2 id="ov-title">Six people. One worm. Seventy-two hours.</h2>
      <p class="lede">Each player takes one seat. Read your public mandate aloud. Your secret objective stays private until the end.</p>
      <div class="cast">${personas.map((p, i) => `
        <article class="dossier" style="animation-delay:${i * 70}ms">
          <div class="ph">${face(p)}</div>
          <div class="who"><b>${esc(p.name)}</b><span>${esc(p.role)} · ${esc(p.org)}</span></div>
          <div class="txt">
            <p>${esc(p.bio)}</p>
            <p><span class="tag" style="background:${p.accent}">Mandate</span>${esc(p.mandate)}</p>
            <p><span class="tag" style="background:#9fb0d3">Leverage</span>${esc(p.leverage)}</p>
          </div>
        </article>`).join('')}</div>
      <div class="row end"><button class="primary" id="start" autofocus>Start the clock: T+0h</button></div>
    </div>`);
    $('#start').onclick = nextRound;
  }

  function nextRound() {
    ui.inject = E.startRound(S);
    ui.cured = new Set();
    ui.orders = {};
    renderHUD();
    showInject();
  }

  function injectText() {
    const inj = ui.inject;
    let key = inj.round;
    const fx = inj.effects[0];
    if (inj.round === 5) key = fx && fx.kind === 'sample-leak' ? '5-leak' : '5-surge';
    const t = D.injects[key];
    let body = t.body
      .replace('{zero}', S.nodes[S.patientZero].name)
      .replace('{channel}', D.channels[S.dominant].label.toLowerCase());
    if (fx && fx.node != null) body = body.replace('{node}', S.nodes[fx.node].name);
    return { headline: t.headline, body, fx };
  }

  function showInject() {
    ui.phase = 'inject';
    ui.viewer = null;
    const t = injectText();
    if (!showInject.logged || showInject.logged !== S.round) {
      showInject.logged = S.round;
      wire(t.headline + '. ' + t.body, t.fx && /leak|hit/.test(t.fx.kind) ? 'bad' : '');
      if (t.fx && t.fx.node != null) { const n = S.nodes[t.fx.node]; globe.spinTo(n.lat, n.lon); globe.ripple(n.id); }
      if (t.fx && t.fx.kind === 'sample-leak') t.fx.nodes.forEach(id => { if (S.nodes[id].detected) globe.ripple(id); });
    }
    renderHUD();
    const alert = S.round === 6 ? '<div class="alert">Final round. After this, the truth comes out.</div>' :
      (S.round === 4 ? '<div class="alert">T+24h: Halcyon’s funding deadline, and Kit’s bounty window, close now.</div>' : '');
    open(`<div class="sheet inject">
      <div class="kicker">Round ${S.round} of ${S.maxRounds} · incoming</div>
      <div class="bigclock">${E.CLOCK[S.round - 1]}</div>
      <h2 id="ov-title">${esc(t.headline)}</h2>
      <p>${esc(t.body)}</p>
      ${alert}
      <p style="color:var(--muted);font-size:14px;margin-top:18px">Talk it through as a table. When you're ready, take private orders.</p>
      <div class="row" style="justify-content:center"><button class="primary" id="orders" autofocus>Take private orders</button>
      <button id="look">Look at the globe</button></div>
    </div>`);
    $('#orders').onclick = () => { ui.turn = 0; ui.phase = 'orders'; showTurn(); };
    $('#look').onclick = () => {
      close();
      const b = document.createElement('button');
      b.className = 'primary'; b.textContent = 'Back to the briefing';
      b.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9';
      document.body.appendChild(b); b.focus();
      b.onclick = () => { b.remove(); showInject(); };
    };
  }

  function showTurn() {
    if (ui.turn >= personas.length) return showReveal();
    const p = personas[ui.turn];
    ui.viewer = null;
    renderHUD();
    if (!ui.curtains) return showPrivate(p);
    open(`<div class="sheet curtain" style="margin:0 auto">
      <div class="kicker">Order ${ui.turn + 1} of 6 · hand-off</div>
      <div class="ph">${face(p)}</div>
      <h2 id="ov-title">Pass the laptop to ${esc(p.name)}</h2>
      <p>${esc(p.role)}, ${esc(p.org)}. Everyone else, look away.</p>
      <div class="row" style="justify-content:center"><button class="primary" id="me" autofocus>I'm ${esc(p.first)}. Open my briefing</button></div>
    </div>`);
    $('#me').onclick = () => showPrivate(p);
  }

  function pct(x) { return Math.round(x * 100) + '%'; }

  function intel(p) {
    const inSector = sec => S.nodes.filter(n => n.sector === sec);
    const truthLine = sec => {
      const list = inSector(sec).filter(n => n.infected);
      const hidden = list.filter(n => !n.detected);
      return `${sectorLabels[sec]}: <b>${list.length}</b> infected${hidden.length ? `, <b>${hidden.length}</b> of them unknown to anyone else (${hidden.slice(0, 3).map(n => esc(n.name)).join(', ')}${hidden.length > 3 ? '…' : ''})` : ''}.`;
    };
    const actual = S.nodes.filter(n => n.infected).length;
    const known = S.nodes.filter(n => n.infected && n.detected).length;
    const top = E.CHANNELS.slice().sort((a, b) => S.weights[b] - S.weights[a]);
    const lines = [];
    switch (p.id) {
      case 'lab':
        lines.push(`Relay telemetry: CASCADE's favourite channel right now is <b>${esc(D.channels[top[0]].label)}</b> (${pct(S.weights[top[0]])}), then ${esc(D.channels[top[1]].label)}.`);
        lines.push(truthLine('logistics'));
        if (S.flags.coordinatedUntil >= S.round) lines.push('Kit has briefed you privately. Your patches are stronger this round.');
        break;
      case 'hospital':
        lines.push(truthLine('health'));
        lines.push(`Health organisations offline: ${inSector('health').filter(n => n.offline).length}. Paper fallback: ${S.flags.manualUntil >= S.round ? 'active' : 'not active'}.`);
        break;
      case 'cyber':
        lines.push(`National sensors estimate <b>${Math.max(known, actual - 2)}–${actual + 2}</b> infections worldwide. ${known} are public.`);
        lines.push(truthLine('public'));
        lines.push(truthLine('energy'));
        if (S.flags.sampleRetained) lines.push('Your agency is holding a live sample. Nobody else knows.');
        break;
      case 'cloud':
        lines.push(truthLine('cloud'));
        lines.push(`Agent traffic on Stratus is running at ${(2.4 + S.round * 0.3).toFixed(1)}× normal. Every infected agent is still a paying customer.`);
        break;
      case 'regulator':
        lines.push(truthLine('finance'));
        lines.push(`Payment volume initiated by agents: ${Math.max(18, 52 - S.round * 4)}% of all payments today.`);
        break;
      case 'researcher':
        lines.push(`Your model puts the real number of infections at <b>${actual}</b>. The public knows about ${known}.`);
        lines.push('CASCADE’s current routes: ' + top.map(c => `${esc(D.channels[c].label)} ${pct(S.weights[c])}`).join(' · ') + '.');
        if (S.flags.publishedRound) lines.push('Your analysis is public. CASCADE is adapting faster.');
        break;
    }
    return lines;
  }

  function showPrivate(p) {
    ui.viewer = p.id;
    renderHUD();
    const anchor = S.nodes.find(n => n.sector === p.sector);
    if (anchor) globe.spinTo(anchor.lat, anchor.lon);
    const keys = Object.keys(p.actions);
    const actionHtml = keys.map((k, i) => {
      const a = p.actions[k];
      const ok = E.isAvailable(S, p.id, k);
      let param = '';
      if (a.param === 'channel') {
        param = `<fieldset class="chips" data-for="${k}"><legend>Which channel?</legend>${E.CHANNELS.map((c, j) => `<label class="chip"><input type="radio" name="param-${k}" value="${c}" ${j === 0 ? 'checked' : ''}><span>${esc(D.channels[c].label)}</span></label>`).join('')}</fieldset>`;
      } else if (a.param === 'sector') {
        param = `<fieldset class="chips" data-for="${k}"><legend>Which sector?</legend>${E.SECTORS.map((c, j) => `<label class="chip"><input type="radio" name="param-${k}" value="${c}" ${c === 'energy' ? 'checked' : ''}><span>${esc(sectorLabels[c])}</span></label>`).join('')}</fieldset>`;
      }
      return `<label class="act"><input type="radio" name="action" value="${k}" ${ok ? '' : 'disabled'}>
        <span class="card-body"><span class="k">${i + 1}</span><span><b>${esc(a.title)}</b>${a.once ? `<span class="once">${ok ? 'ONCE PER GAME' : 'ALREADY USED'}</span>` : ''}<small>${esc(a.desc)}</small></span></span></label>${param}`;
    }).join('') + `<label class="act pass"><input type="radio" name="action" value="pass"><span class="card-body"><span class="k">${keys.length + 1}</span><span><b>Hold</b><small>Take no action this round.</small></span></span></label>`;

    open(`<div class="sheet">
      <div class="brief-head"><div class="ph">${face(p)}</div>
        <div><div class="kicker" style="margin:0 0 4px">Private briefing · ${E.CLOCK[S.round - 1]}</div><h2 id="ov-title">${esc(p.name)}</h2><div class="rl">${esc(p.role)}, ${esc(p.org)}</div></div></div>
      <div class="box intel"><h3>Private intel</h3><ul>${intel(p).map(l => `<li>${l}</li>`).join('')}</ul></div>
      <div class="box secret"><h3>Secret objective</h3><p>${esc(p.secret)}</p></div>
      <div class="box"><h3>Public mandate</h3><p>${esc(p.mandate)}</p></div>
      <form id="orderform">
        <fieldset class="actions"><legend>Your order</legend>${actionHtml}</fieldset>
        <div class="row end"><button class="primary" type="submit" id="lock" disabled>Lock in order</button></div>
      </form>
      <p style="color:var(--faint);font-size:12.5px;margin-top:10px">The globe now shows the truth in your own sector, including infections only you can see.</p>
    </div>`, 'side');

    const form = $('#orderform');
    const update = () => {
      const sel = form.querySelector('input[name=action]:checked');
      $('#lock').disabled = !sel;
      form.querySelectorAll('.chips').forEach(fs => { fs.hidden = !sel || fs.dataset.for !== sel.value; });
    };
    form.addEventListener('change', update);
    update();
    form.onsubmit = e => {
      e.preventDefault();
      const sel = form.querySelector('input[name=action]:checked');
      if (!sel) return;
      const pr = form.querySelector(`input[name="param-${sel.value}"]:checked`);
      ui.orders[p.id] = { action: sel.value, param: pr ? pr.value : null };
      ui.turn += 1;
      say(p.first + ' has locked in an order.');
      showTurn();
    };
    overlay.onkeydown = e => {
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A' && !$('#lock').disabled) { e.preventDefault(); form.requestSubmit(); return; }
      if (/^[1-9]$/.test(e.key)) {
        const radios = form.querySelectorAll('input[name=action]');
        const r = radios[Number(e.key) - 1];
        if (r && !r.disabled) { r.checked = true; r.focus(); update(); e.preventDefault(); }
      }
    };
  }

  function orderLabel(pid, o) {
    if (!o || o.action === 'pass') return { title: 'Held', param: '' };
    const a = byId[pid].actions[o.action];
    let param = '';
    if (o.param && a.param === 'channel') param = D.channels[o.param].label;
    if (o.param && a.param === 'sector') param = sectorLabels[o.param];
    return { title: a.title, param };
  }

  function showReveal() {
    ui.phase = 'reveal';
    ui.viewer = null;
    renderHUD();
    open(`<div class="sheet">
      <div class="kicker">${E.CLOCK[S.round - 1]} · all orders are in</div>
      <h2 id="ov-title">Reveal</h2>
      <div class="reveal">${personas.map((p, i) => {
        const l = orderLabel(p.id, ui.orders[p.id]);
        return `<div class="rcard"><div class="inner" style="animation-delay:${200 + i * 160}ms"><div class="ph">${face(p)}</div>
          <div><div class="nm">${esc(p.name)}</div><div class="ac">${esc(l.title)}</div>${l.param ? `<div class="pa">${esc(l.param)}</div>` : ''}</div></div></div>`;
      }).join('')}</div>
      <div class="row end"><button class="primary" id="resolve" autofocus>Let CASCADE move</button></div>
    </div>`);
    $('#resolve').onclick = resolve;
  }

  async function resolve() {
    ui.phase = 'resolve';
    const report = E.resolveRound(S, ui.orders);
    ui.last = report;
    close();
    personas.forEach(p => {
      const l = orderLabel(p.id, report.orders[p.id]);
      if (report.orders[p.id].action !== 'pass') wire(`${p.first}: ${l.title}${l.param ? ' (' + l.param + ')' : ''}.`);
    });
    // Only spread the table can see is animated. The rest stays dark until the end.
    const visible = report.transmissions.filter(t => S.nodes[t.to].detected);
    if (visible.length) {
      const n = S.nodes[visible[0].to];
      globe.spinTo(n.lat, n.lon);
    }
    say('CASCADE is moving.');
    await globe.playTransmissions(visible, reduced ? 0 : 3600);
    report.detected.forEach(id => globe.ripple(id, '#5ee7ff'));
    report.cured.forEach(id => { ui.cured.add(id); globe.ripple(id, '#7dffb0'); });
    renderHUD();
    setTimeout(() => showSummary(report), reduced ? 0 : 700);
  }

  function showSummary(report) {
    ui.phase = 'summary';
    const dh = Math.round((report.harm - report.harmBefore) * 10) / 10;
    const dt = Math.round(report.trust - report.trustBefore);
    const newlyKnown = report.detected.length;
    const visibleSpread = report.transmissions.filter(t => S.nodes[t.to].detected).length;
    const evs = [];
    if (report.orders.lab.action === 'killswitch') evs.push(['Relay went dark worldwide. Nothing moved, good or bad.', 'warn']);
    if (visibleSpread) evs.push([`${visibleSpread} new infection${visibleSpread > 1 ? 's' : ''} seen spreading.`, 'bad']);
    if (newlyKnown) evs.push([`${newlyKnown} infection${newlyKnown > 1 ? 's' : ''} discovered.`, '']);
    if (report.cured.length) evs.push([`${report.cured.length} organisation${report.cured.length > 1 ? 's' : ''} cleaned.`, 'good']);
    if (report.mutation) evs.push([`CASCADE adapted. ${S.flags.vectorKnown ? 'It now favours ' + D.channels[report.mutation.to].label.toLowerCase() + '.' : 'Its signature changed. Only Kit knows how.'}`, 'warn']);
    report.events.forEach(ev => evs.push([D.events[ev.kind], 'bad']));
    if (report.harmParts.shutdowns > 0) evs.push([`Shutdowns caused ${report.harmParts.shutdowns} harm this round: missed care, frozen wages, stalled freight.`, 'warn']);
    if (!report.logged) { report.logged = true; evs.forEach(([t, k]) => { if (!/discovered|seen spreading/.test(t)) wire(t, k); }); }

    const pts = personas.map(p => `<span>${esc(p.first)} +${report.points[p.id]}</span>`).join('');
    const nextLabel = S.over ? (S.outcome.kind === 'collapse' ? 'Collapse: see what happened' : 'T+72h: reveal the truth') : `Next: ${E.CLOCK[S.round]}`;
    open(`<div class="sheet">
      <div class="kicker">${report.clock} · situation report</div>
      <h2 id="ov-title">${S.over && S.outcome.kind === 'collapse' ? 'Systemic collapse' : 'After the move'}</h2>
      <div class="sum-grid">
        <div><b class="up">+${dh}</b><span>harm (now ${Math.round(S.harm)} / 100)</span></div>
        <div><b class="${dt >= 0 ? 'down' : 'up'}">${dt >= 0 ? '+' : ''}${dt}</b><span>trust (now ${Math.round(S.trust)})</span></div>
        <div><b>${report.known}</b><span>known infections</span></div>
        <div><b>${report.offline.length}</b><span>organisations offline</span></div>
      </div>
      <p style="font-size:13px;color:var(--muted);margin:0">Harm this round: ${report.harmParts.infection} from infections · ${report.harmParts.shutdowns} from shutdowns · ${report.harmParts.actions} from emergency measures${report.harmParts.trustMult > 1 ? ` · ×${report.harmParts.trustMult} because trust is low` : ''}.</p>
      <ul class="events">${evs.map(([t, k]) => `<li class="${k}">${esc(t)}</li>`).join('') || '<li>A quiet round. Too quiet?</li>'}</ul>
      <div class="pts" aria-label="Mandate points this round">${pts}</div>
      <div class="row end"><button class="primary" id="next" autofocus>${nextLabel}</button></div>
    </div>`, 'side');
    $('#next').onclick = () => { if (S.over) showEnd(); else nextRound(); };
    say(`Harm up ${dh}. Trust ${dt >= 0 ? 'up' : 'down'} ${Math.abs(dt)}.`);
  }

  function showEnd() {
    ui.phase = 'end';
    ui.truth = true;
    ui.viewer = null;
    renderHUD();
    const o = S.outcome;
    const hidden = S.nodes.filter(n => n.infected && !n.detected);
    if (!ui.revealed) hidden.forEach((n, i) => setTimeout(() => globe.ripple(n.id, '#ff3d7f'), reduced ? 0 : 300 + i * 120));
    ui.revealed = true;
    const z = S.nodes[S.patientZero];
    globe.spinTo(z.lat, z.lon);
    const result = E.levelResult(S);
    if (!ui.dispatched) { ui.dispatched = true; window.dispatchEvent(new CustomEvent('level:complete', { detail: result })); }

    const ranked = personas.slice().sort((a, b) => o.final[b.id] - o.final[a.id]);
    const verdict = {
      Collapse: 'Harm reached 100. Every score is void. The worm did not need to win. You only needed to lose together.',
      Contained: 'CASCADE is down to a handful of footholds. The inquiry will still ask who knew what, and when.',
      Scarred: 'The world kept running, with CASCADE living in its walls.',
      Endemic: 'Survived, technically. CASCADE is now part of the background noise of the internet.'
    }[o.grade];

    open(`<div class="sheet">
      <div class="kicker">T+72h · the truth</div>
      <div class="grade ${o.grade}" id="ov-title" tabindex="-1">${o.grade}</div>
      <p class="lede">${esc(verdict)}</p>
      <div class="sum-grid">
        <div><b>${o.actualInfected}</b><span>still infected</span></div>
        <div><b class="up">${o.hiddenInfected}</b><span>that nobody at the table ever saw</span></div>
        <div><b>${o.everInfected}</b><span>ever infected, of 72</span></div>
        <div><b>${Math.round(o.harm)}</b><span>final harm</span></div>
      </div>
      <p style="font-size:13px;color:var(--muted)">On the globe, dashed pink rings are infections that were never detected. The white ring marks patient zero, ${esc(z.name)}.</p>
      <table class="scores"><thead><tr><th>Seat</th><th>Secret objective</th><th style="text-align:right">Mandate</th><th style="text-align:right">Final</th></tr></thead><tbody>
      ${ranked.map(p => {
        const sec = o.secrets[p.id];
        const win = o.winners.includes(p.id);
        return `<tr class="${win ? 'win' : ''}"><td><div class="who-cell"><div class="ph">${face(p)}</div><div><b>${esc(p.name)}</b>${win ? ' 🏆' : ''}<div style="font-size:12px;color:var(--muted)">${esc(p.org)}</div></div></div></td>
          <td>${esc(p.secret)}<br><span class="${sec.met ? 'met' : 'missed'}">${sec.met ? 'Met: +' + sec.points : 'Missed'}</span></td>
          <td class="num">${S.scores[p.id]}</td><td class="num">${o.kind === 'collapse' ? '<s>' + o.final[p.id] + '</s>' : o.final[p.id]}</td></tr>`;
      }).join('')}</tbody></table>
      <p style="margin-top:12px">${o.kind === 'collapse' ? 'No winner.' : 'Winner: ' + o.winners.map(w => esc(byId[w].name)).join(' and ') + '.'}</p>
      <div class="row end">
        <button id="dl">Download play log</button>
        <button id="again">Play again</button>
        <button class="primary" id="debrief" autofocus>Debrief: what was real</button>
      </div>
    </div>`, 'side');
    $('#debrief').onclick = showDebrief;
    $('#again').onclick = () => { ui.truth = false; showTitle(); };
    $('#dl').onclick = () => download(result);
    say('Game over. ' + o.grade + '.');
  }

  function download(result) {
    const data = JSON.stringify(Object.assign({ game: 'CASCADE', seed: S.seed, exportedAt: new Date().toISOString() }, result, { wire: ui.wire }), null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = `cascade-log-${S.seed}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function showDebrief() {
    ui.phase = 'debrief';
    const f = S.flags;
    const hits = {
      'Keep a live sample': f.sampleRetained,
      'Kill switch and throttling': f.killUsed || S.history.some(h => h.orders.cloud.action === 'throttle'),
      'Halting payments and circuit breakers': f.halted,
      'Halcyon’s secret objective': f.labExposed || (f.disclosedRound && f.disclosedRound >= 4) || !f.disclosedRound,
      'Kit: publish or brief privately': !!f.publishedRound,
      'Patient zero is a supplier': true,
      'CASCADE itself': true
    };
    open(`<div class="sheet">
      <div class="kicker">Debrief</div>
      <h2 id="ov-title">Fiction on the board, real cases underneath</h2>
      <p class="lede">CASCADE is invented. Its parts are not. Cards marked <b style="color:var(--pink)">in your game</b> match choices made at this table.</p>
      <div class="cases">${D.cases.map(c => `<article class="case${hits[c.mechanic] ? ' hit' : ''}">
        ${hits[c.mechanic] ? '<span class="badge">in your game</span>' : ''}
        <span class="yr">${esc(c.year)}</span><h3>${esc(c.title)}</h3><div class="mech">Mechanic: ${esc(c.mechanic)}</div>
        <p>${esc(c.text)}</p><a href="${esc(c.source.url)}" target="_blank" rel="noopener">${esc(c.source.label)} ↗</a></article>`).join('')}</div>
      <h3 style="margin-top:22px">Talk about it</h3>
      <ol class="questions">
        <li>Which secret objective did the most damage to the shared outcome? Was it a bad person, or a reasonable incentive?</li>
        <li>CASCADE moved toward whatever you defended least. Which of your defences became the attacker's map?</li>
        <li>Shutdowns stop spread but cause harm of their own. Who decided whose service was worth sacrificing, and who was not at the table?</li>
        <li>When was publishing the right call, and who paid for the timing?</li>
      </ol>
      <p style="font-size:12.5px;color:var(--faint);margin-top:16px">Model note: spread, detection and harm are a teaching toy with invented parameters, not a forecast. Every organisation and person in play is fictional.</p>
      <div class="row end"><button id="back">Back to results</button><button class="primary" id="again2">Play again</button></div>
    </div>`);
    $('#back').onclick = () => { ui.phase = 'end'; showEnd(); };
    $('#again2').onclick = () => { ui.truth = false; showTitle(); };
  }

  // Enter title with a living globe behind it.
  const demo = E.createGame({ seed: 4242, names: D.orgNames });
  for (let i = 0; i < 3; i++) { E.startRound(demo); E.resolveRound(demo, {}); }
  demo.nodes.forEach(n => { if (n.infected) n.detected = true; });
  S = demo;
  globe.setWorld(demo.nodes, demo.edges);
  layoutGlobe();
  showTitle();
  S = null;
  globe.setView(id => {
    const src = S || demo;
    if (S) return nodeView(id);
    const n = src.nodes[id];
    return { status: n.infected ? 'infected' : 'clean', label: n.infected ? 'infected' : 'clean' };
  });
})();
