/* CASCADE — the operations board. Interactive Canvas 2D network map:
 * six sector districts, links coloured by channel, live traffic packets,
 * click to select, wheel/pinch to zoom, drag to pan. No libraries. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const PINK = '#ff3d7f';
  const GREEN = '#7dffb0';
  const AMBER = '#ffb347';
  const CHANNEL_COLORS = { docs: '#8ab4ff', email: '#9be7c4', code: '#ffb86b', api: '#c792ea', web: '#7fdbff' };

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function glowSprite(hex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(hex, 0.9)); gr.addColorStop(0.25, rgba(hex, 0.35)); gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }

  function create(canvas, opts) {
    const ctx = canvas.getContext('2d');
    const sectors = opts.sectors;
    const order = ['health', 'finance', 'energy', 'public', 'logistics'];
    const glows = {};
    const glow = h => glows[h] || (glows[h] = glowSprite(h));
    let W = 0, H = 0, DPR = 1;
    let nodes = [], edges = [], view = () => ({ status: 'unknown' });
    let stats = () => '';
    let selected = null, hover = null, highlight = null;
    let zoom = 1, panX = 0, panY = 0;
    let reduced = !!opts.reducedMotion;
    let fx = [], packets = [], floats = [], parts = [];
    let targets = null, frost = 0, slowmo = 0, shakeT = 0, shakeMag = 0, dropHover = null;
    let drag = null;
    const pointers = new Map();
    let pinch = null;
    const centers = {};

    // ----- layout in world units (-1..1) -----
    function layout() {
      order.forEach((sec, i) => {
        const a = -Math.PI / 2 + i * TAU / order.length;
        centers[sec] = [Math.cos(a) * 0.66, Math.sin(a) * 0.62];
      });
      centers.cloud = [0, 0.02];
      const bySec = {};
      nodes.forEach(n => { (bySec[n.sector] = bySec[n.sector] || []).push(n); });
      Object.keys(bySec).forEach(sec => {
        const list = bySec[sec].slice().sort((a, b) => b.size - a.size || a.id - b.id);
        const [cx, cy] = centers[sec];
        list.forEach((n, i) => {
          const r = (sec === 'cloud' ? 0.072 : 0.066) * Math.sqrt(i + 0.35);
          const t = i * 2.39996 + (sec === 'cloud' ? 0.6 : order.indexOf(sec));
          n.x = cx + Math.cos(t) * r;
          n.y = cy + Math.sin(t) * r * 0.92;
        });
      });
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    }
    const scale = () => Math.min(W, H * 1.15) / 2.35 * zoom;
    const toScreen = (x, y) => [W / 2 + (x + panX) * scale(), H / 2 + (y + panY) * scale()];
    const toWorld = (sx, sy) => [(sx - W / 2) / scale() - panX, (sy - H / 2) / scale() - panY];
    const nodeRadius = n => (n.size === 3 ? 9 : n.size === 2 ? 7 : 5.5) * Math.sqrt(zoom);

    function curve(a, b) {
      // control point pulled toward the centre so cross-district links arc
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const same = a.sector === b.sector;
      const k = same ? 0.0 : 0.35;
      return [mx * (1 - k), my * (1 - k)];
    }
    function bez(a, c, b, t) {
      const u = 1 - t;
      return [u * u * a.x + 2 * u * t * c[0] + t * t * b.x, u * u * a.y + 2 * u * t * c[1] + t * t * b.y];
    }

    function hitTest(sx, sy) {
      let best = null, bd = Infinity;
      for (const n of nodes) {
        const [x, y] = toScreen(n.x, n.y);
        const d = Math.hypot(x - sx, y - sy);
        // generous hit area (44px+), and live targets reach further while a card is armed
        const isT = targets && targets.has(n.id);
        const r = Math.max(22, nodeRadius(n) + 10) + (isT ? 12 : 0);
        const score = isT ? d - 14 : d;
        if (d < r && score < bd) { bd = score; best = n; }
      }
      return best;
    }

    // ----- input -----
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 2) {
        const [p1, p2] = [...pointers.values()];
        pinch = { d: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), zoom };
        drag = null;
      } else {
        drag = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false, slop: e.pointerType === 'mouse' ? 8 : 14 };
      }
    });
    canvas.addEventListener('pointermove', e => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pointers.size === 2) {
        const [p1, p2] = [...pointers.values()];
        zoom = Math.max(0.7, Math.min(3.2, pinch.zoom * Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / pinch.d));
        return;
      }
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > drag.slop) drag.moved = true;
        if (drag.moved) { panX = drag.px + dx / scale(); panY = drag.py + dy / scale(); }
      }
      const h = hitTest(sx, sy);
      if (h !== hover) { hover = h; if (opts.onHover) opts.onHover(h ? h.id : null); }
      canvas.style.cursor = drag && drag.moved ? 'grabbing' : (hover ? 'pointer' : 'grab');
    });
    canvas.addEventListener('pointerup', e => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (drag && !drag.moved) {
        const rect = canvas.getBoundingClientRect();
        const h = hitTest(e.clientX - rect.left, e.clientY - rect.top);
        select(h ? h.id : null, true);
      }
      drag = null;
    });
    canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); drag = null; pinch = null; });
    canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; if (opts.onHover) opts.onHover(null); } });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const [wx, wy] = toWorld(sx, sy);
      zoom = Math.max(0.7, Math.min(3.2, zoom * Math.exp(-e.deltaY * 0.0015)));
      const [wx2, wy2] = toWorld(sx, sy);
      panX += wx2 - wx; panY += wy2 - wy;
    }, { passive: false });
    canvas.addEventListener('dblclick', () => resetView());

    function select(id, fromUser) {
      selected = id == null ? null : nodes[id];
      if (selected && !reduced) fx.push({ kind: 'select', id, t0: performance.now(), dur: 500 });
      if (opts.onSelect) opts.onSelect(id, fromUser);
    }
    function resetView() { zoom = 1; panX = 0; panY = 0; }
    function focus(id) {
      const n = nodes[id];
      if (!n) return;
      const tx = -n.x * 0.6, ty = -n.y * 0.6;
      if (reduced) { panX = tx; panY = ty; return; }
      fx.push({ kind: 'pan', t0: performance.now(), dur: 600, from: [panX, panY], to: [tx, ty] });
    }

    // ----- effects API -----
    function ripple(id, color, big) { fx.push({ kind: 'ripple', id, color: color || PINK, t0: performance.now(), dur: big ? 1600 : 1100, big }); }
    function sweep(id) { fx.push({ kind: 'sweep', id, t0: performance.now(), dur: reduced ? 300 : 900 }); }
    function shield(id) { fx.push({ kind: 'shield', id, t0: performance.now(), dur: 900 }); }
    const now0 = () => performance.now();
    function stamp(id, text, color) { floats.push({ id, text, color: color || '#fff', t0: now0(), dur: 1500, big: true }); }
    function float(id, text, color) { if (floats.length < 40) floats.push({ id, text, color: color || '#ff8db5', t0: now0(), dur: 1300, dx: (Math.random() - 0.5) * 18 }); }
    function burst(id, color, count) {
      if (reduced) { ripple(id, color, true); return; }
      for (let i = 0; i < (count || 26); i++) {
        const a = Math.random() * TAU, v = 60 + Math.random() * 160;
        parts.push({ id, x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: color || GREEN, t0: now0(), dur: 700 + Math.random() * 600, s: 3 + Math.random() * 4 });
      }
    }
    function wave(channel, color) { fx.push({ kind: 'wave', channel, color: color || CHANNEL_COLORS[channel], t0: now0(), dur: reduced ? 400 : 1600 }); }
    function sonar(color) { fx.push({ kind: 'sonar', color: color || '#5ee7ff', t0: now0(), dur: reduced ? 400 : 1800 }); }
    function bolt(id) { fx.push({ kind: 'bolt', id, t0: now0(), dur: 650, seed: Math.random() * 1000 }); }
    function lockSector(sec, color) { fx.push({ kind: 'lock', sector: sec, color: color || '#ffd166', t0: now0(), dur: 1400 }); }
    function shake(mag) { if (reduced) return; shakeT = now0(); shakeMag = Math.max(shakeMag, mag || 6); }
    function nodeAt(cx, cy) { const r = canvas.getBoundingClientRect(); const h = hitTest(cx - r.left, cy - r.top); return h ? h.id : null; }
    function screenPos(id) { const n = nodes[id]; const r = canvas.getBoundingClientRect(); if (!n) return [r.left + W / 2, r.top + H / 2]; const [x, y] = toScreen(n.x, n.y); return [r.left + x, r.top + y]; }
    function packet(from, to, color, dur) {
      const e = edges.find(x => (x.a === from && x.b === to) || (x.a === to && x.b === from));
      if (!e || reduced) return;
      packets.push({ e, forward: e.a === from, color: color || AMBER, t0: performance.now(), dur: dur || 900 });
    }

    // ----- render -----
    function frame(now) {
      draw(now);
      requestAnimationFrame(frame);
    }

    function draw(now) {
      let sx0 = 0, sy0 = 0;
      if (shakeMag > 0) {
        const k = Math.max(0, 1 - (now - shakeT) / 450);
        if (k <= 0) shakeMag = 0; else { sx0 = (Math.random() - 0.5) * shakeMag * k * 2; sy0 = (Math.random() - 0.5) * shakeMag * k * 2; }
      }
      ctx.setTransform(DPR, 0, 0, DPR, sx0 * DPR, sy0 * DPR);
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      bg.addColorStop(0, '#0d1633'); bg.addColorStop(0.6, '#070b1d'); bg.addColorStop(1, '#03050d');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // world grid
      const sc = scale();
      const step = 0.1 * sc;
      if (step > 8) {
        const [ox, oy] = toScreen(0, 0);
        ctx.fillStyle = 'rgba(120,160,255,0.07)';
        for (let x = ox % step; x < W; x += step) for (let y = oy % step; y < H; y += step) ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      }

      // apply camera animations
      fx = fx.filter(f => {
        if (f.kind !== 'pan') return true;
        const t = Math.min(1, (now - f.t0) / f.dur);
        const e = 1 - Math.pow(1 - t, 3);
        panX = f.from[0] + (f.to[0] - f.from[0]) * e; panY = f.from[1] + (f.to[1] - f.from[1]) * e;
        return t < 1;
      });

      const vis = nodes.map(n => view(n.id) || { status: 'unknown' });
      const time = now / 1000;

      // districts
      Object.keys(centers).forEach(sec => {
        const [x, y] = toScreen(centers[sec][0], centers[sec][1]);
        const r = (sec === 'cloud' ? 0.3 : 0.29) * sc;
        const col = sectors[sec].color;
        const on = !highlight || highlight.includes(sec);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(col, on ? 0.12 : 0.04)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        const heat = nodes.filter(n => n.sector === sec && (vis[n.id].status === 'infected')).length;
        if (heat) {
          const hp = Math.min(1, heat / 5) * (reduced ? 1 : 0.75 + 0.25 * Math.sin(time * 3 + x));
          const hg = ctx.createRadialGradient(x, y, 0, x, y, r * 1.05);
          hg.addColorStop(0, rgba(PINK, 0.16 * hp)); hg.addColorStop(1, rgba(PINK, 0));
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, r * 1.05, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = rgba(col, on ? (highlight ? 0.55 : 0.22) : 0.08);
        ctx.lineWidth = highlight && on ? 1.5 : 1;
        ctx.setLineDash([3, 6]);
        ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        // label
        const ly = y - r * 0.78 - 8;
        ctx.textAlign = 'center';
        ctx.font = '700 11px ui-monospace, "SF Mono", Menlo, monospace';
        ctx.fillStyle = rgba(col, on ? 0.95 : 0.35);
        ctx.fillText((sectors[sec].glyph + ' ' + sectors[sec].label).toUpperCase(), x, ly);
        const st = stats(sec);
        if (st) {
          ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
          ctx.fillStyle = on ? 'rgba(200,214,240,.8)' : 'rgba(200,214,240,.3)';
          ctx.fillText(st, x, ly + 14);
        }
      });

      // edges
      const sel = selected ? selected.id : null;
      for (const e of edges) {
        const A = nodes[e.a], B = nodes[e.b];
        const va = vis[e.a], vb = vis[e.b];
        const hot = (va.status === 'infected' || va.status === 'hidden') && (vb.status === 'infected' || vb.status === 'hidden');
        const mine = sel != null && (e.a === sel || e.b === sel);
        const dim = highlight && !highlight.includes(A.sector) && !highlight.includes(B.sector);
        const c = curve(A, B);
        const [ax, ay] = toScreen(A.x, A.y), [bx, by] = toScreen(B.x, B.y), [cx, cy] = toScreen(c[0], c[1]);
        ctx.strokeStyle = hot ? rgba(PINK, 0.55) : rgba(CHANNEL_COLORS[e.channel], mine ? 0.85 : dim ? 0.05 : 0.16);
        ctx.lineWidth = mine ? 2 : hot ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke();
      }

      // packets
      ctx.globalCompositeOperation = 'lighter';
      packets = packets.filter(p => {
        const t = Math.max(0, (now - p.t0) / p.dur);
        if (t >= 1) return false;
        const A = nodes[p.e.a], B = nodes[p.e.b], c = curve(A, B);
        for (let k = 0; k < 6; k++) {
          const tt = Math.max(0, t - k * 0.04);
          const f = p.forward ? tt : 1 - tt;
          const [wx, wy] = bez(A, c, B, f);
          const [x, y] = toScreen(wx, wy);
          const s = k === 0 ? 20 : 14 - k * 2;
          ctx.globalAlpha = k === 0 ? 1 : 0.5 - k * 0.07;
          ctx.drawImage(glow(p.color), x - s / 2, y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        return true;
      });
      ctx.globalCompositeOperation = 'source-over';

      // drop targets while a card is being played
      if (targets) {
        for (const n of nodes) {
          if (!targets.has(n.id)) continue;
          const [x, y] = toScreen(n.x, n.y);
          const r = nodeRadius(n) + 7 + (reduced ? 0 : Math.sin(time * 6 + n.id) * 2);
          ctx.strokeStyle = dropHover === n.id ? '#ffffff' : 'rgba(255,209,102,.85)';
          ctx.lineWidth = dropHover === n.id ? 3 : 1.6;
          ctx.beginPath(); ctx.arc(x, y, r + (dropHover === n.id ? 4 : 0), 0, TAU); ctx.stroke();
        }
      }
      // nodes
      for (const n of nodes) {
        const v = vis[n.id];
        const [x, y] = toScreen(n.x, n.y);
        let r = nodeRadius(n);
        if (hover === n) r *= 1.18;
        const col = sectors[n.sector].color;
        const dim = targets ? (targets.has(n.id) ? 1 : 0.25) : (highlight && !highlight.includes(n.sector) ? 0.45 : 1);
        ctx.globalAlpha = dim;
        if (v.status === 'infected' || v.status === 'hidden') {
          const pulse = reduced ? 1 : 0.8 + 0.2 * Math.sin(time * 5 + n.id);
          ctx.globalCompositeOperation = 'lighter';
          const gs = r * 6 * pulse;
          ctx.drawImage(glow(PINK), x - gs / 2, y - gs / 2, gs, gs);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = v.status === 'hidden' ? 'rgba(80,10,40,.9)' : PINK;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
          if (v.status === 'hidden') { ctx.setLineDash([3, 3]); ctx.strokeStyle = PINK; }
          ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
        } else if (v.status === 'offline') {
          ctx.fillStyle = '#20263a';
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#8a93ad'; ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.6); ctx.lineTo(x + r * 0.6, y + r * 0.6); ctx.stroke();
          if (v.infected) { ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(x + r * 0.7, y - r * 0.7, 3, 0, TAU); ctx.fill(); }
        } else {
          const verified = v.status === 'clean' || v.status === 'cured';
          ctx.fillStyle = verified ? rgba(v.status === 'cured' ? GREEN : col, 0.9) : '#151c36';
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          ctx.strokeStyle = rgba(v.status === 'cured' ? GREEN : col, verified ? 1 : 0.45);
          ctx.lineWidth = verified ? 1.6 : 1.2;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
          if (!verified && r > 6) {
            ctx.fillStyle = rgba(col, 0.55);
            ctx.font = `700 ${Math.round(r * 1.05)}px ui-sans-serif, system-ui`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('?', x, y + 0.5);
            ctx.textBaseline = 'alphabetic';
          }
          if (verified && r > 5) {
            ctx.strokeStyle = '#061018'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(x - r * 0.4, y); ctx.lineTo(x - r * 0.1, y + r * 0.35); ctx.lineTo(x + r * 0.45, y - r * 0.35); ctx.stroke();
          }
        }
        if (v.mark) {
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, r + 8, 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // selection reticle
      if (selected) {
        const [x, y] = toScreen(selected.x, selected.y);
        const r = nodeRadius(selected) + 9;
        ctx.save(); ctx.translate(x, y); ctx.rotate(reduced ? 0 : time * 0.8);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, r, i * Math.PI / 2 + 0.25, i * Math.PI / 2 + 1.25); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1;
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(x + dx * (r + 3), y + dy * (r + 3)); ctx.lineTo(x + dx * (r + 10), y + dy * (r + 10)); ctx.stroke(); });
      }

      // effects
      fx = fx.filter(f => {
        if (f.kind === 'pan') return true;
        const t = Math.max(0, (now - f.t0) / f.dur);
        if (t >= 1) return false;
        if (f.kind === 'wave') {
          ctx.globalCompositeOperation = 'lighter';
          for (const e of edges) {
            if (e.channel !== f.channel) continue;
            const A = nodes[e.a], B = nodes[e.b], c = curve(A, B);
            const [ax, ay] = toScreen(A.x, A.y), [bx, by] = toScreen(B.x, B.y), [cx, cy] = toScreen(c[0], c[1]);
            ctx.strokeStyle = rgba(f.color, 0.9 * (1 - t)); ctx.lineWidth = 3 * (1 - t) + 1;
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke();
            const [px, py] = toScreen(...bez(A, c, B, t));
            ctx.drawImage(glow(f.color), px - 9, py - 9, 18, 18);
          }
          ctx.globalCompositeOperation = 'source-over';
          return true;
        }
        if (f.kind === 'sonar') {
          const [x, y] = toScreen(0, 0);
          const R = t * Math.max(W, H) * 0.9;
          ctx.strokeStyle = rgba(f.color, 0.7 * (1 - t)); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
          ctx.strokeStyle = rgba(f.color, 0.35 * (1 - t)); ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, R * 0.8, 0, TAU); ctx.stroke();
          return true;
        }
        if (f.kind === 'lock') {
          const [x, y] = toScreen(centers[f.sector][0], centers[f.sector][1]);
          const r = 0.25 * sc;
          ctx.strokeStyle = rgba(f.color, 1 - t); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, t * 2)); ctx.stroke();
          return true;
        }
        const n = nodes[f.id];
        if (!n) return false;
        const [x, y] = toScreen(n.x, n.y);
        const r = nodeRadius(n);
        if (f.kind === 'ripple') {
          ctx.strokeStyle = rgba(f.color, (1 - t) * 0.9);
          ctx.lineWidth = 2.5 * (1 - t) + 0.5;
          ctx.beginPath(); ctx.arc(x, y, r + t * (f.big ? 60 : 34), 0, TAU); ctx.stroke();
        } else if (f.kind === 'sweep') {
          const R = r + 34;
          const a = t * TAU * 1.5;
          const g = ctx.createRadialGradient(x, y, 0, x, y, R);
          g.addColorStop(0, 'rgba(94,231,255,0)'); g.addColorStop(1, `rgba(94,231,255,${0.35 * (1 - t)})`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, a - 0.9, a); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = `rgba(94,231,255,${0.6 * (1 - t)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
        } else if (f.kind === 'shield') {
          ctx.strokeStyle = `rgba(200,210,235,${1 - t})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, r + 4 + t * 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, t * 1.6)); ctx.stroke();
        } else if (f.kind === 'bolt') {
          ctx.strokeStyle = `rgba(255,240,180,${1 - t})`; ctx.lineWidth = 3; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16;
          ctx.beginPath(); let bx = x, by = -10; ctx.moveTo(bx, by);
          const steps = 9;
          for (let i = 1; i <= steps; i++) { const yy = -10 + (y + 10) * i / steps; const xx = x + (i === steps ? 0 : Math.sin(f.seed + i * 7.3) * 22); ctx.lineTo(xx, yy); }
          ctx.stroke(); ctx.shadowBlur = 0;
          if (t < 0.3) { ctx.fillStyle = `rgba(255,240,200,${0.25 * (1 - t / 0.3)})`; ctx.fillRect(0, 0, W, H); }
        } else if (f.kind === 'select') {
          ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - t)})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x, y, r + 30 * (1 - t) + 8, 0, TAU); ctx.stroke();
        }
        return true;
      });

      // particles
      ctx.globalCompositeOperation = 'lighter';
      parts = parts.filter(p => {
        const t = Math.max(0, (now - p.t0) / p.dur);
        if (t >= 1) return false;
        const n = nodes[p.id]; if (!n) return false;
        const [x, y] = toScreen(n.x, n.y);
        const e = 1 - Math.pow(1 - t, 2);
        const px = x + p.vx * e * 0.6, py = y + p.vy * e * 0.6 + 30 * t * t;
        const s = p.s * (1 - t) * 3;
        ctx.globalAlpha = 1 - t;
        ctx.drawImage(glow(p.color), px - s, py - s, s * 2, s * 2);
        return true;
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      // floating numbers and stamps
      floats = floats.filter(f => {
        const t = Math.max(0, (now - f.t0) / f.dur);
        if (t >= 1) return false;
        const n = nodes[f.id]; if (!n) return false;
        const [x, y] = toScreen(n.x, n.y);
        ctx.textAlign = 'center';
        if (f.big) {
          const pop = t < 0.15 ? 0.6 + t / 0.15 * 0.6 : 1.2 - Math.min(0.2, (t - 0.15));
          ctx.save(); ctx.translate(x, y - 26 - t * 26); ctx.scale(pop, pop); ctx.rotate(-0.06);
          ctx.font = '900 15px ui-monospace, "SF Mono", Menlo, monospace';
          const w = ctx.measureText(f.text).width + 16;
          ctx.globalAlpha = t > 0.75 ? (1 - t) / 0.25 : 1;
          ctx.fillStyle = 'rgba(5,8,22,.85)'; ctx.strokeStyle = f.color; ctx.lineWidth = 2;
          roundRect(-w / 2, -13, w, 24, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 4);
          ctx.restore(); ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = 1 - t;
          ctx.font = '800 12px ui-monospace, "SF Mono", Menlo, monospace';
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, x + f.dx, y - 14 - t * 34);
          ctx.globalAlpha = 1;
        }
        return true;
      });
      // persistent overlays: kill-switch frost, throttle slow-motion
      if (frost > 0) {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.7);
        g.addColorStop(0, 'rgba(140,220,255,0)'); g.addColorStop(1, `rgba(160,225,255,${0.28 * frost})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = `rgba(200,240,255,${0.35 * frost})`; ctx.lineWidth = 1;
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4, R = Math.max(W, H) * (0.42 + (i % 5) * 0.04);
          const x = W / 2 + Math.cos(a) * R * 0.9, y = H / 2 + Math.sin(a) * R * 0.6;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 8 * Math.cos(k), y - 8 * Math.sin(k)); ctx.lineTo(x + 8 * Math.cos(k), y + 8 * Math.sin(k)); ctx.stroke(); }
        }
        ctx.font = '800 12px ui-monospace, "SF Mono", Menlo, monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(200,240,255,${0.8 * frost})`; ctx.fillText('ALL AGENTS FROZEN', W / 2, H - 56);
      }
      if (slowmo > 0) {
        ctx.fillStyle = `rgba(120,90,255,${0.07 * slowmo})`; ctx.fillRect(0, 0, W, H);
        ctx.font = '800 12px ui-monospace, "SF Mono", Menlo, monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(200,180,255,${0.8 * slowmo})`; ctx.fillText('COMPUTE THROTTLED · SPREAD SLOWED', W / 2, H - (frost ? 74 : 56));
      }

      // hover label
      if (hover) {
        const v = vis[hover.id];
        const [x, y] = toScreen(hover.x, hover.y);
        const label = hover.name;
        const sub = sectors[hover.sector].label + ' · ' + (v.label || v.status);
        ctx.font = '600 13px ui-sans-serif, system-ui, -apple-system, sans-serif';
        const w1 = ctx.measureText(label).width;
        ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
        const w2 = ctx.measureText(sub).width;
        const bw = Math.max(w1, w2) + 20;
        let bx = x + 16, by = y - 50;
        if (bx + bw > W - 8) bx = x - bw - 16;
        if (by < 8) by = y + 16;
        ctx.fillStyle = 'rgba(6,10,26,.92)'; ctx.strokeStyle = 'rgba(140,200,255,.4)'; ctx.lineWidth = 1;
        roundRect(bx, by, bw, 42, 8); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#eef4ff'; ctx.font = '600 13px ui-sans-serif, system-ui, -apple-system, sans-serif';
        ctx.fillText(label, bx + 10, by + 17);
        ctx.fillStyle = v.status === 'infected' || v.status === 'hidden' ? '#ff8db5' : '#9fb3d9';
        ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
        ctx.fillText(sub, bx + 10, by + 33);
      }
    }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);

    return {
      setWorld(n, e) { nodes = n.map(x => ({ id: x.id, sector: x.sector, name: x.name, size: x.size })); edges = e.slice(); layout(); selected = null; fx = []; packets = []; },
      setView(fn) { view = fn; },
      setStats(fn) { stats = fn; },
      setHighlight(list) { highlight = list; },
      setReducedMotion(r) { reduced = r; },
      select, focus, resetView, ripple, sweep, shield, packet, resize,
      stamp, float, burst, wave, sonar, bolt, lockSector, shake, nodeAt, screenPos,
      setTargets(set) { targets = set; if (!set) dropHover = null; },
      setDropHover(id) { dropHover = id; },
      setFrost(v) { frost = v; }, setSlow(v) { slowmo = v; },
      get selected() { return selected ? selected.id : null; },
      CHANNEL_COLORS
    };
  }

  window.CascadeBoard = { create, CHANNEL_COLORS };
})();
