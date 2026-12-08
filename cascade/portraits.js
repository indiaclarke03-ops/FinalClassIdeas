/* CASCADE — procedural SVG portraits of the six fictional decision makers.
 * Stylised editorial illustration: duotone background, rim light, no photos. */
(function () {
  'use strict';

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = c => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function hairBack(style, c) {
    switch (style) {
      case 'bob':   return `<path d="M30 60 C26 28 94 28 90 60 L92 92 C80 98 40 98 28 92 Z" fill="${c}"/>`;
      case 'curly': return [[38,44,15],[60,34,17],[82,44,15],[32,62,13],[88,62,13],[34,80,11],[86,80,11]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
      case 'bun':   return `<circle cx="60" cy="24" r="11" fill="${c}"/>`;
      default: return '';
    }
  }

  function hairFront(style, c) {
    const hi = shade(c, 0.12);
    switch (style) {
      case 'bob':   return `<path d="M34 58 C34 34 86 30 88 58 C78 46 62 40 46 44 C40 48 36 52 34 58 Z" fill="${c}"/><path d="M50 40 C62 36 76 40 84 50" stroke="${hi}" stroke-width="2" fill="none" opacity=".6"/>`;
      case 'short': return `<path d="M36 56 C34 32 86 30 85 54 C80 44 70 40 58 41 C48 42 40 46 36 56 Z" fill="${c}"/>`;
      case 'bun':   return `<path d="M36 56 C36 32 84 32 84 56 C76 42 64 38 52 40 C44 42 38 48 36 56 Z" fill="${c}"/><path d="M48 38 C58 35 70 37 78 44" stroke="${hi}" stroke-width="2" fill="none" opacity=".5"/>`;
      case 'swept': return `<path d="M35 56 C32 30 88 26 86 52 C84 44 76 38 66 38 C56 38 46 44 35 56 Z" fill="${c}"/><path d="M44 42 C56 32 76 32 84 44" stroke="${hi}" stroke-width="3" fill="none" opacity=".55"/>`;
      case 'curly': return [[44,40,9],[56,35,10],[68,35,10],[79,41,9],[38,50,7],[84,50,7]].map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
      case 'undercut': return `<path d="M36 58 C34 50 36 44 40 40 L84 40 C86 46 86 52 85 56 C86 40 78 30 62 30 C50 30 40 36 38 46 Z" fill="${shade(c, -0.05)}"/><path d="M40 44 C46 26 82 24 90 40 C80 36 66 36 56 40 C50 42 44 44 40 44 Z" fill="${c}"/><path d="M50 34 C62 28 78 30 88 38" stroke="${shade(c, 0.25)}" stroke-width="2.5" fill="none" opacity=".7"/>`;
      default: return '';
    }
  }

  function portrait(p, accent, opts) {
    opts = opts || {};
    const uid = 'p' + Math.random().toString(36).slice(2, 8);
    const skin = p.skin, skinShade = shade(skin, -0.12), skinLight = shade(skin, 0.08);
    const jacket = p.jacket, lapel = shade(jacket, 0.08);
    const glasses = p.glasses ? `<g fill="none" stroke="#0c0f18" stroke-width="2"><rect x="43" y="58" width="14" height="10" rx="4"/><rect x="63" y="58" width="14" height="10" rx="4"/><path d="M57 62 L63 62"/></g><path d="M45 60 L50 59" stroke="${accent}" stroke-width="1" opacity=".7"/>` : '';
    const beard = p.beard ? `<path d="M44 74 C46 90 74 90 76 74 C72 82 48 82 44 74 Z" fill="${p.hairColor}" opacity=".85"/>` : '';
    const earrings = p.earrings ? `<circle cx="37" cy="72" r="2" fill="${accent}"/><circle cx="83" cy="72" r="2" fill="${accent}"/>` : '';
    const body = p.hoodie
      ? `<path d="M14 140 C16 108 34 96 60 96 C86 96 104 108 106 140 Z" fill="${jacket}"/><path d="M40 98 C44 112 76 112 80 98" fill="none" stroke="${lapel}" stroke-width="5"/><path d="M52 104 L50 124 M68 104 L70 124" stroke="${shade(jacket, 0.18)}" stroke-width="1.5"/>`
      : `<path d="M12 140 C14 108 32 96 60 96 C88 96 106 108 108 140 Z" fill="${jacket}"/><path d="M50 98 L60 120 L70 98 Z" fill="#e9eef7"/><path d="M48 97 L60 122 L44 140 L34 104 Z" fill="${lapel}"/><path d="M72 97 L60 122 L76 140 L86 104 Z" fill="${lapel}"/>`;

    return `<svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${opts.label || 'Illustrated portrait'}" class="portrait-svg">
  <defs>
    <radialGradient id="${uid}bg" cx="70%" cy="20%" r="95%"><stop offset="0" stop-color="${accent}" stop-opacity=".55"/><stop offset=".55" stop-color="#121a33"/><stop offset="1" stop-color="#070a16"/></radialGradient>
    <linearGradient id="${uid}sk" x1="0" x2="1"><stop offset="0" stop-color="${skinShade}"/><stop offset=".6" stop-color="${skin}"/><stop offset="1" stop-color="${skinLight}"/></linearGradient>
    <pattern id="${uid}scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#fff" opacity=".035"/></pattern>
  </defs>
  <rect width="120" height="140" fill="url(#${uid}bg)"/>
  <circle cx="60" cy="60" r="44" fill="none" stroke="${accent}" stroke-opacity=".18"/>
  ${hairBack(p.hair, p.hairColor)}
  ${body}
  <path d="M52 82 L52 98 C56 102 64 102 68 98 L68 82 Z" fill="${skinShade}"/>
  <ellipse cx="37" cy="64" rx="4" ry="6" fill="${skinShade}"/><ellipse cx="83" cy="64" rx="4" ry="6" fill="${skin}"/>
  <path d="M38 58 C38 36 82 36 82 58 L81 70 C79 84 70 90 60 90 C50 90 41 84 39 70 Z" fill="url(#${uid}sk)"/>
  ${beard}
  <g fill="#14121a"><ellipse cx="50" cy="63" rx="2.4" ry="1.8"/><ellipse cx="70" cy="63" rx="2.4" ry="1.8"/></g>
  <path d="M45 57 L54 56 M66 56 L75 57" stroke="${shade(p.hairColor, 0.05)}" stroke-width="2" stroke-linecap="round"/>
  <path d="M60 64 L58 73 L62 74" fill="none" stroke="${skinShade}" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M53 80 C57 82 63 82 67 80" fill="none" stroke="${shade(skin, -0.25)}" stroke-width="1.8" stroke-linecap="round"/>
  ${glasses}${earrings}
  ${hairFront(p.hair, p.hairColor)}
  <path d="M82 52 C86 64 84 78 76 86" fill="none" stroke="${accent}" stroke-width="2.2" opacity=".75" stroke-linecap="round"/>
  <path d="M104 140 C104 118 96 106 84 101" fill="none" stroke="${accent}" stroke-width="2" opacity=".6"/>
  <rect width="120" height="140" fill="url(#${uid}scan)"/>
</svg>`;
  }

  window.CascadePortraits = { portrait };
})();
