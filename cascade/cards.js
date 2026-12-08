/* CASCADE — the visual vocabulary of play: icons, action cards, option effect icons, wildcards.
 * Icons are simple 24px stroke drawings, inline so the game stays dependency-free. */
window.CASCADE_UI = (function () {
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    plug: '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5"/><path d="M4 4l16 16"/>',
    bandage: '<rect x="1.5" y="8" width="21" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M10.5 12h.01M13.5 12h.01M12 10.5h.01M12 13.5h.01"/>',
    megaphone: '<path d="M3 10v4h4l6 5V5L7 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>',
    power: '<path d="M18.4 6.6a9 9 0 1 1-12.8 0"/><path d="M12 2v10"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
    heal: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/><path d="M12 9v6M9 12h6"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6.5-6.5"/>',
    zapoff: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/><path d="M2 2l20 20"/>',
    zap: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
    antenna: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
    crosshair: '<circle cx="12" cy="12" r="9"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
    vial: '<path d="M9 2h6M10 2v6L5 18a3 3 0 0 0 2.7 4h8.6A3 3 0 0 0 19 18L14 8V2"/><path d="M7 15h10"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    funnel: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
    snow: '<path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1L19.1 4.9"/><path d="M9 3l3 2 3-2M9 21l3-2 3 2M3 9l2 3-2 3M21 9l-2 3 2 3"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
    gavel: '<path d="M14 13l-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="M16 16l6-6M8 8l6-6M9 7l8 8"/>',
    chip: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>',
    mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 7l10 7 10-7"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.3c-.5-.9-1.6-1.3-3-1.3-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.4M12 6v2M12 16v2"/>',
    home: '<path d="M3 11l9-8 9 8v10H3z"/><path d="M13 10l-3 4.5h4L11 19"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M1 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/><path d="M17 4a4 4 0 0 1 0 8M23 21v-1a6 6 0 0 0-4-5.6"/>',
    bio: '<circle cx="12" cy="12" r="2.4"/><circle cx="12" cy="4.8" r="2.4"/><circle cx="5.8" cy="16" r="2.4"/><circle cx="18.2" cy="16" r="2.4"/><path d="M12 7.2v2.4M7.9 14.8l2-1.1M16.1 14.8l-2-1.1"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="16" cy="8" r="1.2"/><circle cx="8" cy="16" r="1.2"/>',
    skull: '<path d="M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3 6v4h10v-4c1.5-1 3-3 3-6a8 8 0 0 0-8-8z"/><circle cx="9" cy="10.5" r="1.6"/><circle cx="15" cy="10.5" r="1.6"/><path d="M10 20v-2.5M14 20v-2.5"/>',
    hex: '<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    umbrella: '<path d="M23 12a11 11 0 0 0-22 0z"/><path d="M12 12v8a2 2 0 0 0 4 0"/>',
    undo: '<path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 1 0 2.1-9.4L1 10"/>',
    flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-3-1.5 2-2 4-2 7 0 4 3 7 7 7z"/>',
    siren: '<path d="M7 18v-6a5 5 0 0 1 10 0v6"/><path d="M5 21h14M12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
    hospital: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M12 8v8M8 12h8"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
    ransom: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0"/><path d="M12 15v2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    ambulance: '<path d="M1 7h12v10H1zM13 10h5l4 4v3h-9z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/><path d="M7 9v5M4.5 11.5h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>'
  };
  const icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] || P.star}</svg>`;

  // Action cards. kind drives the board effect: scan, cure, shield, wave, sonar, freeze, slow, trust, bolt, lock.
  const cards = {
    lab: {
      investigate: { icon: 'search', name: 'Telemetry probe', line: 'Check one logistics or cloud dot', kind: 'scan' },
      revoke: { icon: 'plug', name: 'Uninstall', line: 'Clean a confirmed infection, anywhere', kind: 'cure' },
      patch: { icon: 'bandage', name: 'Emergency patch', line: 'Harden one route everywhere', kind: 'wave' },
      disclose: { icon: 'megaphone', name: 'Go public', line: 'Trust up · reveals some hidden infections', kind: 'sonar' },
      killswitch: { icon: 'power', name: 'Kill switch', line: 'Freeze ALL agents this period. Huge outage', kind: 'freeze' }
    },
    hospital: {
      investigate: { icon: 'search', name: 'Inspect', line: 'Check one hospital', kind: 'scan' },
      isolate: { icon: 'shield', name: 'Isolate', line: 'Cut a hospital off for 2 periods', kind: 'shield' },
      restore: { icon: 'heal', name: 'Restore', line: 'Clean an infected hospital and harden it', kind: 'cure' },
      telemetry: { icon: 'pulse', name: 'Network scan', line: 'Check every hospital at once', kind: 'sonar' }
    },
    cyber: {
      sweep: { icon: 'radar', name: 'Sweep', line: 'Check a dot and all its links, anywhere', kind: 'scan' },
      shutdown: { icon: 'zapoff', name: 'Shut down', line: 'Take energy or public services offline', kind: 'bolt' },
      sensors: { icon: 'antenna', name: 'National sensors', line: 'See more traffic, find more infections', kind: 'sonar' },
      attribute: { icon: 'crosshair', name: 'Blame a state', line: 'Trust up. Geopolitics later', kind: 'trust' },
      retain: { icon: 'vial', name: 'Keep a sample', line: 'Secret', kind: 'trust' }
    },
    cloud: {
      investigate: { icon: 'search', name: 'Region audit', line: 'Check one cloud region', kind: 'scan' },
      quarantine: { icon: 'box', name: 'Quarantine', line: 'Clean a confirmed infection; it goes offline 1 period', kind: 'cure' },
      filter: { icon: 'funnel', name: 'API filter', line: 'Harden agent-to-agent traffic', kind: 'wave', channel: 'api' },
      throttle: { icon: 'gauge', name: 'Throttle', line: 'Slow all spread. Hurts households', kind: 'slow' }
    },
    regulator: {
      investigate: { icon: 'search', name: 'Examine', line: 'Check one bank or payment firm', kind: 'scan' },
      freezeBank: { icon: 'snow', name: 'Freeze firm', line: 'Halt one finance firm for 2 periods', kind: 'shield' },
      breakers: { icon: 'lock', name: 'Circuit breakers', line: 'Harden every finance firm', kind: 'lock' },
      briefing: { icon: 'mic', name: 'Press briefing', line: 'Trust +7, backfires if bad news follows', kind: 'trust' },
      mandate: { icon: 'gavel', name: 'Force reporting', line: 'Everyone must report. Reveals infections', kind: 'sonar' }
    },
    researcher: {
      investigate: { icon: 'search', name: 'Probe', line: 'Check any dot', kind: 'scan' },
      reverse: { icon: 'chip', name: 'Reverse-engineer', line: 'Learn the worm’s routes (private)', kind: 'trust' },
      detector: { icon: 'radar', name: 'Detector', line: 'Each hidden infection: 35% found', kind: 'sonar' },
      brief: { icon: 'mail', name: 'Brief Halcyon', line: 'Their patches get stronger', kind: 'trust' },
      publish: { icon: 'doc', name: 'Publish', line: 'Routes revealed for all; worm adapts faster', kind: 'sonar' }
    }
  };

  // Effect chips: [meter, direction, size]. Meters: fraud, patients, households, trust, spread, reveal, points, defence, risk.
  const chipInfo = {
    fraud: { icon: 'coin', label: 'Fraud', bad: '+' },
    patients: { icon: 'heart', label: 'Patients harmed', bad: '+' },
    households: { icon: 'home', label: 'Households cut off', bad: '+' },
    trust: { icon: 'users', label: 'Trust', bad: '-' },
    spread: { icon: 'bio', label: 'Spread', bad: '+' },
    reveal: { icon: 'eye', label: 'Reveal infections', bad: '-' },
    points: { icon: 'star', label: 'Points for the owner', bad: '-' },
    defence: { icon: 'shield', label: 'Defences', bad: '-' },
    risk: { icon: 'dice', label: 'Gamble', bad: null }
  };
  const options = {
    yank: { icon: 'plug', short: 'Pull it everywhere', chips: [['defence', '+', 3], ['households', '+', 2], ['trust', '+', 1]] },
    advisory: { icon: 'news', short: 'Advisory only', chips: [['defence', '+', 1], ['trust', '+', 1]] },
    silent: { icon: 'moon', short: 'Fix it quietly', chips: [['defence', '+', 2], ['points', '+', 2], ['risk', 'Leak later: trust −15']] },
    stall: { icon: 'dice', short: 'Stall and trace', chips: [['risk', '65%: trace the gang']] },
    manual: { icon: 'doc', short: 'Paper and phones', chips: [['patients', '+', 2], ['defence', '+', 3]] },
    signoff: { icon: 'hand', short: 'Human sign-off', chips: [['patients', '+', 1], ['defence', '+', 2]] },
    monitor: { icon: 'eye', short: 'Keep agents running', chips: [['points', '+', 1], ['spread', '+', 1]] },
    freeze: { icon: 'snow', short: 'Freeze payments', chips: [['spread', '-', 3], ['households', '+', 2], ['trust', '-', 1]] },
    confirm: { icon: 'check', short: 'Confirm over $10k', chips: [['defence', '+', 2], ['households', '+', 1]] },
    banks: { icon: 'money', short: 'Leave it to banks', chips: [['trust', '-', 2], ['points', '+', 1]] },
    pay: { icon: 'coin', short: 'Pay $25M', chips: [['fraud', '+', 1], ['trust', '-', 2], ['risk', '55%: real kill code']] },
    refuse: { icon: 'x', short: 'Refuse publicly', chips: [['trust', '+', 2]] },
    hackback: { icon: 'target', short: 'Hack back', chips: [['spread', '-', 3], ['risk', 'Blowback: trust −10']] },
    partner: { icon: 'users', short: 'Ask for a takedown', chips: [['spread', '-', 1], ['trust', '+', 1]] },
    watch: { icon: 'eye', short: 'Keep watching', chips: [['points', '+', 2]] },
    blackout: { icon: 'power', short: 'Global blackout', chips: [['spread', '-', 3], ['households', '+', 3]] },
    targeted: { icon: 'crosshair', short: 'Targeted shutdown', chips: [['spread', '-', 2]] },
    trust: { icon: 'moon', short: 'Trust the patches', chips: [['points', '+', 2], ['risk', 'Hidden infections detonate']] }
  };
  const flashes = {
    journalist: { icon: 'news', options: { confirm: [['trust', '+', 1]], nocomment: [['trust', '-', 1]], deny: [['trust', '+', 1], ['risk', 'If exposed: −15']] } },
    ambulance: { icon: 'ambulance', options: { divert: [['patients', '+', 1]], keep: [['risk', 'If infected: patients +110']] } },
    substation: { icon: 'zap', options: { island: [['households', '+', 1], ['reveal', '+', 1]], monitor: [['risk', 'If infected: +240k homes']] } },
    rumour: { icon: 'megaphone', options: { presser: [['trust', '+', 2]], ignore: [['trust', '-', 2]] } },
    mules: { icon: 'money' }, copycat: { icon: 'copy' }
  };
  const wildcards = {
    overclock: { icon: 'zap', name: 'Overclock', text: 'Every seat gets +1 action point this period.' },
    hotfix: { icon: 'bandage', name: 'Community hotfix', text: 'Volunteers harden the worm’s favourite route by 30%.' },
    campaign: { icon: 'megaphone', name: 'Calm the public', text: 'A clear public message: trust +8.' },
    volunteers: { icon: 'users', name: 'Volunteer analysts', text: 'Five likely organisations get checked right now.' },
    honeypot: { icon: 'hex', name: 'Honeypot', text: 'All traffic is visible, and the next 3 infections are caught the moment they happen.' },
    floodlight: { icon: 'sun', name: 'Floodlight', text: 'Every hidden infection linked to a confirmed one is exposed.' },
    insurance: { icon: 'umbrella', name: 'Reinsurance', text: 'All damage this period is cut by a third.' },
    clawback: { icon: 'undo', name: 'Claw back', text: 'Banks recover up to $150M of stolen money.' },
    coldsnap: { icon: 'snow', name: 'Cold snap', text: 'The worm’s command server goes dark: no spread for the first 6 ticks.' },
    gamble: { icon: 'dice', name: 'Double or nothing', text: 'Flip a coin. Heads: 60% of hidden infections exposed. Tails: two new infections and the worm adapts.' },
    devil: { icon: 'skull', name: 'Emergency powers', text: '+2 action points for every seat. Civil liberties outcry: trust −10.' },
    darkweb: { icon: 'flame', name: 'Buy the source code', text: 'Every hidden infection exposed. The seller takes $120M and the press finds out: trust −4.' }
  };
  const rarityLabel = { common: 'Common', rare: 'Rare', legendary: 'Legendary', gamble: 'Gamble', cursed: 'Cursed' };
  const alertIcons = { 1: 'plug', 2: 'hospital', 3: 'money', 4: 'ransom', 5: 'target', 6: 'moon' };

  return { icon, cards, chipInfo, options, flashes, wildcards, rarityLabel, alertIcons };
})();
