/* CASCADE — synthesized sound (Web Audio). No audio files, nothing loads until the first click. */
(function () {
  'use strict';
  let ctx = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem('cascade-muted') === '1'; } catch (e) { /* private mode */ }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    return ctx;
  }
  function tone(freq, start, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  const S = {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    // Emergency Alert System-style two-tone (853 Hz + 960 Hz), short.
    alarm() { for (let i = 0; i < 3; i++) { tone(853, i * 0.55, 0.45, 'square', 0.07); tone(960, i * 0.55, 0.45, 'square', 0.07); } },
    flash() { tone(1200, 0, 0.12, 'square', 0.08); tone(1200, 0.18, 0.12, 'square', 0.08); tone(1500, 0.36, 0.2, 'square', 0.08); },
    tick() { tone(1800, 0, 0.04, 'square', 0.05); },
    urgent() { tone(660, 0, 0.09, 'sawtooth', 0.06); },
    click() { tone(520, 0, 0.05, 'triangle', 0.08); },
    good() { tone(660, 0, 0.12, 'sine', 0.14); tone(990, 0.1, 0.22, 'sine', 0.12); },
    bad() { tone(220, 0, 0.35, 'sawtooth', 0.09, 110); },
    detect() { tone(880, 0, 0.08, 'triangle', 0.1); tone(660, 0.07, 0.12, 'triangle', 0.08); },
    spread() { tone(180, 0, 0.12, 'sine', 0.05, 120); },
    reveal() { tone(392, 0, 0.6, 'sine', 0.1); tone(523, 0.15, 0.6, 'sine', 0.08); tone(784, 0.3, 0.8, 'sine', 0.07); },
    boom() { tone(90, 0, 1.2, 'sawtooth', 0.14, 40); tone(60, 0.05, 1.4, 'sine', 0.2, 30); },
    isMuted() { return muted; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem('cascade-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master) master.gain.value = m ? 0 : 0.55;
    }
  };
  window.CascadeAudio = S;
})();
