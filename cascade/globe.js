/* CASCADE — the network globe. Canvas 2D with a hand-rolled 3D projection,
 * additive glow sprites and animated transmission packets. No libraries. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const INFECT = '#ff3d7f';
  const CURED = '#7dffb0';

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function unit(lat, lon) {
    const la = lat * DEG, lo = lon * DEG;
    return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
  }
  function slerp(p, q, t) {
    const d = Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
    const om = Math.acos(d);
    if (om < 1e-4) return p.slice();
    const so = Math.sin(om);
    const a = Math.sin((1 - t) * om) / so, b = Math.sin(t * om) / so;
    return [a * p[0] + b * q[0], a * p[1] + b * q[1], a * p[2] + b * q[2]];
  }

  function makeGlow(hex, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, rgba(hex, 1));
    gr.addColorStop(0.18, rgba(hex, 0.55));
    gr.addColorStop(0.45, rgba(hex, 0.14));
    gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function create(canvas, opts) {
    const ctx = canvas.getContext('2d');
    const sectorColors = opts.sectorColors;
    const glows = {};
    const glow = hex => glows[hex] || (glows[hex] = makeGlow(hex, 128));

    let W = 0, H = 0, DPR = 1;
    let layout = { x: 0.5, y: 0.52, r: 0.36 };
    let yaw = 0.6, tilt = 0.32, vYaw = 0, vTilt = 0;
    let autoSpin = 0.045; // rad/s
    let reduced = !!opts.reducedMotion;
    let nodes = [], edges = [], view = () => ({ status: 'clean' });
    let packets = [], ripples = [];
    let hover = null, onHover = null;
    let dragging = false, lastX = 0, lastY = 0, lastMove = 0;
    let bg = null;
    let t0 = performance.now(), last = t0;
    let spinTarget = null;
    let running = true;

    // Fibonacci sphere of land-less "data dots"
    const DOTS = [];
    const NDOTS = 1400;
    for (let i = 0; i < NDOTS; i++) {
      const y = 1 - (i / (NDOTS - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963229728653;
      DOTS.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      buildBackground();
    }

    function buildBackground() {
      bg = document.createElement('canvas');
      bg.width = canvas.width; bg.height = canvas.height;
      const g = bg.getContext('2d');
      g.scale(DPR, DPR);
      const gr = g.createRadialGradient(W * 0.62, H * 0.3, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
      gr.addColorStop(0, '#13204a');
      gr.addColorStop(0.45, '#080d22');
      gr.addColorStop(1, '#03050d');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      // nebula wisps
      [[0.15, 0.2, '#3b1f6b', 0.22], [0.85, 0.8, '#0f4a6b', 0.18], [0.75, 0.15, '#5a1840', 0.12]].forEach(([x, y, c, a]) => {
        const n = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, Math.max(W, H) * 0.45);
        n.addColorStop(0, rgba(c, a)); n.addColorStop(1, rgba(c, 0));
        g.fillStyle = n; g.fillRect(0, 0, W, H);
      });
      // stars
      let seed = 7;
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 420; i++) {
        const s = r() < 0.92 ? 0.7 : 1.4;
        g.fillStyle = `rgba(220,230,255,${0.15 + r() * 0.55})`;
        g.fillRect(r() * W, r() * H, s, s);
      }
    }

    function geom() {
      const R = Math.min(W, H) * layout.r;
      return { cx: W * layout.x, cy: H * layout.y, R };
    }

    function rot(p) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
      const x = p[0] * cy + p[2] * sy;
      const z1 = -p[0] * sy + p[2] * cy;
      const y = p[1] * ct - z1 * st;
      const z = p[1] * st + z1 * ct;
      return [x, y, z];
    }

    function setWorld(n, e) {
      nodes = n.map(x => ({ id: x.id, sector: x.sector, name: x.name, p: unit(x.lat, x.lon), sx: 0, sy: 0, z: 0, phase: Math.random() * TAU }));
      edges = e.map(x => {
        const p = nodes[x.a].p, q = nodes[x.b].p;
        const ang = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
        const lift = 0.04 + 0.22 * ang / Math.PI;
        const pts = [];
        const N = 28;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const s = slerp(p, q, t);
          const k = 1 + lift * Math.sin(Math.PI * t);
          pts.push([s[0] * k, s[1] * k, s[2] * k]);
        }
        return { a: x.a, b: x.b, channel: x.channel, pts, scr: pts.map(() => [0, 0, 0, false]) };
      });
      packets = []; ripples = [];
    }

    function edgeBetween(a, b) {
      for (const e of edges) if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return e;
      return null;
    }

    function playTransmissions(list, totalMs) {
      if (reduced || !list.length) {
        list.forEach(t => ripple(t.to, INFECT));
        return Promise.resolve();
      }
      const now = performance.now();
      const ticks = Math.max(1, Math.max.apply(null, list.map(t => t.tick || 0)) + 1);
      const slot = totalMs / ticks;
      list.forEach(t => {
        const e = edgeBetween(t.from, t.to);
        if (!e) return;
        const forward = e.a === t.from;
        const start = now + (t.tick || 0) * slot + Math.random() * slot * 0.35;
        packets.push({ e, forward, start, dur: slot * 0.6, to: t.to, done: false });
      });
      return new Promise(res => setTimeout(res, totalMs + 150));
    }

    function ripple(id, color) {
      ripples.push({ id, color: color || INFECT, start: performance.now(), dur: reduced ? 900 : 1300 });
    }

    function spinTo(lat, lon) {
      // Bring a lat/lon to the front of the globe.
      const targetYaw = -lon * DEG;
      let d = ((targetYaw - yaw) % TAU + TAU * 1.5) % TAU - TAU / 2;
      spinTarget = { yaw: yaw + d, tilt: Math.max(-0.6, Math.min(0.8, lat * DEG * 0.8)) };
      if (reduced) { yaw = spinTarget.yaw; tilt = spinTarget.tilt; spinTarget = null; }
    }

    // ------- interaction -------
    canvas.addEventListener('pointerdown', e => {
      dragging = true; lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
      spinTarget = null;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        const { R } = geom();
        yaw += dx / R; tilt = Math.max(-1.2, Math.min(1.2, tilt + dy / R));
        const dt = Math.max(1, performance.now() - lastMove);
        vYaw = (dx / R) / dt * 1000; vTilt = (dy / R) / dt * 1000;
        lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
      }
      let best = null, bd = 16 * 16;
      for (const n of nodes) {
        if (n.z < 0) continue;
        const d = (n.sx - mx) ** 2 + (n.sy - my) ** 2;
        if (d < bd) { bd = d; best = n; }
      }
      if (best !== hover) { hover = best; if (onHover) onHover(hover ? hover.id : null); }
      canvas.style.cursor = dragging ? 'grabbing' : (hover ? 'pointer' : 'grab');
    });
    const end = () => { dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; if (onHover) onHover(null); } });

    // ------- render -------
    function frame(now) {
      if (!running) { last = now; requestAnimationFrame(frame); return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const time = (now - t0) / 1000;
      if (!dragging) {
        if (spinTarget) {
          yaw += (spinTarget.yaw - yaw) * Math.min(1, dt * 3.2);
          tilt += (spinTarget.tilt - tilt) * Math.min(1, dt * 3.2);
          if (Math.abs(spinTarget.yaw - yaw) < 0.002) spinTarget = null;
        } else {
          yaw += vYaw * dt; tilt = Math.max(-1.2, Math.min(1.2, tilt + vTilt * dt));
          vYaw *= Math.pow(0.04, dt); vTilt *= Math.pow(0.04, dt);
          if (!reduced) yaw += autoSpin * dt;
        }
      }
      draw(now, time);
      requestAnimationFrame(frame);
    }

    function draw(now, time) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (bg) ctx.drawImage(bg, 0, 0, W, H);
      const { cx, cy, R } = geom();

      // atmosphere
      const atm = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.38);
      atm.addColorStop(0, 'rgba(94,231,255,0.30)');
      atm.addColorStop(0.25, 'rgba(94,160,255,0.10)');
      atm.addColorStop(1, 'rgba(94,160,255,0)');
      ctx.fillStyle = atm;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.38, 0, TAU); ctx.fill();

      // body
      const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      body.addColorStop(0, '#16285a');
      body.addColorStop(0.6, '#0a1430');
      body.addColorStop(1, '#050a1c');
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();

      // data dots
      for (const d of DOTS) {
        const p = rot(d);
        if (p[2] <= 0) continue;
        const a = 0.06 + p[2] * 0.32;
        ctx.fillStyle = `rgba(140,180,255,${a})`;
        const s = 0.6 + p[2] * 0.9;
        ctx.fillRect(cx + p[0] * R - s / 2, cy - p[1] * R - s / 2, s, s);
      }

      // rim light
      ctx.strokeStyle = 'rgba(140,220,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();

      // project nodes
      const vis = {};
      for (const n of nodes) {
        const p = rot(n.p);
        n.sx = cx + p[0] * R; n.sy = cy - p[1] * R; n.z = p[2];
        vis[n.id] = view(n.id) || { status: 'clean' };
      }

      // edges
      ctx.lineCap = 'round';
      for (const e of edges) {
        const va = vis[e.a], vb = vis[e.b];
        const hot = (va.status === 'infected' || va.status === 'hidden') && (vb.status === 'infected' || vb.status === 'hidden');
        const dim = va.dim && vb.dim;
        const col = hot ? INFECT : '#7fb6ff';
        const baseA = hot ? 0.42 : (dim ? 0.05 : 0.14);
        let prev = null;
        for (let i = 0; i < e.pts.length; i++) {
          const p = rot(e.pts[i]);
          const visible = p[2] > 0 || (p[0] * p[0] + p[1] * p[1]) > 1;
          const s = e.scr[i];
          s[0] = cx + p[0] * R; s[1] = cy - p[1] * R; s[2] = p[2]; s[3] = visible;
          if (prev && prev[3] && visible) {
            const a = baseA * (0.45 + 0.55 * Math.max(0, (p[2] + 1) / 2));
            ctx.strokeStyle = rgba(col, a);
            ctx.lineWidth = hot ? 1.4 : 0.9;
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(s[0], s[1]); ctx.stroke();
          }
          prev = s;
        }
      }

      // nodes (back to front)
      const order = nodes.slice().sort((a, b) => a.z - b.z);
      ctx.globalCompositeOperation = 'lighter';
      for (const n of order) {
        if (n.z < -0.02) continue;
        const v = vis[n.id];
        const depth = 0.55 + 0.45 * n.z;
        const alpha = (v.dim ? 0.22 : 1) * depth;
        const sc = sectorColors[n.sector];
        let col = sc, gsize = 26, core = 2.6;
        if (v.status === 'infected' || v.status === 'hidden') {
          col = INFECT;
          const pulse = reduced ? 1 : 0.75 + 0.25 * Math.sin(time * 4 + n.phase);
          gsize = 54 * pulse; core = 4.2;
        } else if (v.status === 'offline') {
          col = '#4d5672'; gsize = 0; core = 2.6;
        } else if (v.status === 'cured') {
          col = CURED; gsize = 40;
        }
        if (gsize) {
          ctx.globalAlpha = alpha * (v.status === 'clean' ? 0.75 : 1);
          ctx.drawImage(glow(col), n.sx - gsize / 2, n.sy - gsize / 2, gsize, gsize);
        }
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const n of order) {
        if (n.z < -0.02) continue;
        const v = vis[n.id];
        const depth = 0.55 + 0.45 * n.z;
        const alpha = (v.dim ? 0.3 : 1) * depth;
        ctx.globalAlpha = alpha;
        if (v.status === 'offline') {
          ctx.strokeStyle = '#8e97b3'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(n.sx, n.sy, 4, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(n.sx - 2.6, n.sy - 2.6); ctx.lineTo(n.sx + 2.6, n.sy + 2.6); ctx.stroke();
          if (v.infected) { ctx.fillStyle = INFECT; ctx.beginPath(); ctx.arc(n.sx, n.sy, 1.6, 0, TAU); ctx.fill(); }
        } else if (v.status === 'infected' || v.status === 'hidden') {
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(n.sx, n.sy, 2.2, 0, TAU); ctx.fill();
          ctx.strokeStyle = INFECT; ctx.lineWidth = 1.6;
          if (v.status === 'hidden') ctx.setLineDash([2.5, 2.5]);
          const rr = 6 + (reduced ? 0 : 2 * Math.sin(time * 4 + n.phase));
          ctx.beginPath(); ctx.arc(n.sx, n.sy, rr, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = v.status === 'cured' ? CURED : sectorColors[n.sector];
          ctx.beginPath(); ctx.arc(n.sx, n.sy, 2.4, 0, TAU); ctx.fill();
        }
        if (v.mark) {
          ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(n.sx, n.sy, 10, 0, TAU); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // packets
      ctx.globalCompositeOperation = 'lighter';
      packets = packets.filter(pk => {
        const t = (now - pk.start) / pk.dur;
        if (t < 0) return true;
        if (t >= 1) { if (!pk.done) { pk.done = true; ripple(pk.to, INFECT); } return false; }
        const N = pk.e.pts.length - 1;
        const trail = 7;
        for (let k = trail; k >= 0; k--) {
          const tt = Math.max(0, t - k * 0.025);
          const f = pk.forward ? tt : 1 - tt;
          const idx = Math.min(N - 1, Math.floor(f * N));
          const s = pk.e.scr[idx];
          if (!s[3]) continue;
          const size = k === 0 ? 22 : 14 - k;
          ctx.globalAlpha = k === 0 ? 1 : 0.5 * (1 - k / trail);
          ctx.drawImage(glow(INFECT), s[0] - size / 2, s[1] - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
        return true;
      });
      ctx.globalCompositeOperation = 'source-over';

      // ripples
      ripples = ripples.filter(r => {
        const t = (now - r.start) / r.dur;
        if (t >= 1) return false;
        const n = nodes[r.id];
        if (!n || n.z < 0) return true;
        ctx.strokeStyle = rgba(r.color, (1 - t) * 0.9);
        ctx.lineWidth = 2 * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(n.sx, n.sy, 6 + t * 30, 0, TAU); ctx.stroke();
        return true;
      });

      // hover label
      if (hover && hover.z > 0) {
        const v = vis[hover.id];
        const label = hover.name;
        const sub = (opts.sectorLabels[hover.sector] || hover.sector) + ' · ' + (v.label || v.status);
        ctx.font = '600 13px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
        const w1 = ctx.measureText(label).width;
        ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
        const w2 = ctx.measureText(sub).width;
        const bw = Math.max(w1, w2) + 20;
        let bx = hover.sx + 14, by = hover.sy - 46;
        if (bx + bw > W - 8) bx = hover.sx - bw - 14;
        if (by < 8) by = hover.sy + 14;
        ctx.fillStyle = 'rgba(6,10,26,.88)';
        ctx.strokeStyle = 'rgba(140,200,255,.35)';
        ctx.lineWidth = 1;
        roundRect(ctx, bx, by, bw, 42, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#eef4ff';
        ctx.font = '600 13px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.fillText(label, bx + 10, by + 17);
        ctx.fillStyle = v.status === 'infected' || v.status === 'hidden' ? '#ff8db5' : '#9fb3d9';
        ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
        ctx.fillText(sub, bx + 10, by + 33);
      }
    }

    function roundRect(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);

    return {
      setWorld,
      setView(fn) { view = fn; },
      setLayout(l) { layout = Object.assign(layout, l); },
      setReducedMotion(r) { reduced = r; },
      playTransmissions,
      ripple,
      spinTo,
      onHover(cb) { onHover = cb; },
      setRunning(r) { running = r; },
      resize
    };
  }

  window.CascadeGlobe = { create };
})();
