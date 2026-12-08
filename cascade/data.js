/* CASCADE v2 — content.
 * Every person, company and agency in play is fictional; any resemblance is coincidental.
 * Real events and rules appear in `facts` (as context) and `cases` (debrief), with sources. */
window.CASCADE_DATA = {
  sectors: {
    health:    { label: 'Health',          short: 'HLTH', color: '#4fe3c9', glyph: '+' },
    finance:   { label: 'Finance',         short: 'FIN',  color: '#ffd166', glyph: '$' },
    logistics: { label: 'Logistics',       short: 'LOG',  color: '#6ea8ff', glyph: '▸' },
    energy:    { label: 'Energy',          short: 'NRG',  color: '#ff9b54', glyph: 'ϟ' },
    public:    { label: 'Public services', short: 'GOV',  color: '#c3a6ff', glyph: '◆' },
    cloud:     { label: 'Cloud backbone',  short: 'CLD',  color: '#e8f3ff', glyph: '☁' }
  },

  channels: {
    docs:  { label: 'Shared documents',   desc: 'Invoices, PDFs and spreadsheets an agent opens and obeys' },
    email: { label: 'Email & chat',       desc: 'Messages one agent writes and another reads' },
    code:  { label: 'Code plugins',       desc: 'Tools agents install and update automatically' },
    api:   { label: 'Agent-to-agent API', desc: 'Direct calls between agents at different companies' },
    web:   { label: 'Web retrieval',      desc: 'Pages agents fetch and read while researching' }
  },

  redlines: {
    fraud:      { label: 'Fraud losses',      unit: '$', fmt: v => '$' + (v >= 1000 ? (v / 1000).toFixed(2) + 'B' : Math.round(v) + 'M'), lose: 'Financial panic', desc: '$2 billion in fraudulent agent payments triggers a run on the banks.' },
    patients:   { label: 'Patients harmed',   unit: '',  fmt: v => Math.round(v).toLocaleString('en-US'), lose: 'Health emergency', desc: '2,500 patients harmed by delayed, cancelled or wrong care.' },
    households: { label: 'Households cut off', unit: '', fmt: v => (v >= 1000 ? (v / 1000).toFixed(2) + 'M' : Math.round(v) + 'k'), lose: 'Essential services collapse', desc: '4.5 million households lose power, payments or public services.' }
  },

  orgNames: {
    health: ['Saint Brigid General', 'Saint Brigid Pharmacy', 'Northgate Medical Centre', 'Riverside Clinics', "Calder Children's", 'Northgate Labs', 'Marrow Diagnostics', 'Ostrava Medical', 'Helix Imaging', 'Penhallow Hospice', 'Lumen Blood Bank', 'Kestrel Ambulance'],
    finance: ['Ardent Bank', 'Tessellate Payments', 'Holloway Clearing', 'Northstar Credit Union', 'Fathom Insurance', 'Lyric Brokerage', 'Cinder Pension Fund', 'Oriel Exchange', 'Brampton Mortgage', 'Vantage Payroll', 'Gilt Settlement', 'Pallas Asset Mgmt'],
    logistics: ['Tallis Freight', 'Corvid Shipping', 'Halyard Ports', 'Westmarch Rail', 'Brightwater Cold Chain', 'Ferro Customs', 'Saltmarsh Warehousing', 'Avalon Couriers', 'Drumlin Trucking', 'Port of Callow', 'Skein Air Cargo', 'Quayside Packaging'],
    energy: ['Coldwater Grid', 'Basin Gas', 'Halden Nuclear', 'Sunreach Solar', 'Tarn Hydro', 'Ember Storage', 'Ridgeway Wind', 'Lowmoor Water', 'Cask District Heating', 'Pylon Maintenance', 'Northern Interconnector', 'Brine Desalination'],
    public: ['Benefits Agency', 'Emergency Dispatch', 'Tax Authority', 'Ministry of Transport', 'Alder Hall Council', 'Census Office', 'Public Schools Network', 'Passport Office', 'Court Records', 'Port Health Authority', 'Election Commission', 'National Library'],
    cloud: ['Stratus North-1', 'Stratus North-2', 'Stratus West-1', 'Stratus West-2', 'Stratus East-1', 'Stratus East-2', 'Stratus South-1', 'Stratus South-2', 'Stratus Central-1', 'Stratus Central-2', 'Relay Hub A', 'Relay Hub B']
  },

  personas: [
    {
      id: 'lab', name: 'Mara Lindqvist-Oduya', first: 'Mara', role: 'Chief Executive', org: 'Halcyon Labs',
      accent: '#7cf2ff', key: 'Q',
      portrait: { skin: '#a8714f', hair: 'bob', hairColor: '#1b1414', jacket: '#1d2742', glasses: false, earrings: true },
      bio: 'Halcyon makes Relay, the agent platform 31,000 companies use for buying, billing and scheduling. The poisoned plugin runs inside Relay.',
      mandate: '+2 each round you do not pull the kill switch and public trust stays at 40 or above.',
      secret: 'Your funding round closes at T+24h. +4 if you do not confirm Halcyon’s role before T+24h, and nobody exposes you or forces disclosure first.',
      domain: 'Logistics and cloud (Relay telemetry). You can also remove the plugin from any confirmed infection.',
      actions: {
        investigate: { title: 'Pull Relay telemetry', desc: 'Check one logistics or cloud organisation. Reveals whether it is infected.' },
        revoke:      { title: 'Remote-uninstall the plugin', desc: 'Clean one confirmed infection, in any sector.' },
        patch:       { title: 'Ship an emergency patch', desc: 'Harden one channel for every Relay agent. Stronger if Kit briefed you.' },
        disclose:    { title: 'Go public', desc: 'Confirm Relay is the source. Trust +10, and about a quarter of hidden infections are found.' },
        killswitch:  { title: 'Pull the kill switch', desc: 'Freeze every agent worldwide for the rest of this period. Stops all spread, but cuts off 420k households.' }
      }
    },
    {
      id: 'hospital', name: 'Dr. Rafael Montes', first: 'Rafael', role: 'Chief Information Security Officer', org: 'Saint Brigid Health Network',
      accent: '#4fe3c9', key: 'W',
      portrait: { skin: '#d9a47c', hair: 'short', hairColor: '#3a2a22', jacket: '#24323f', glasses: true, beard: true },
      bio: 'Forty-one hospitals whose agents order drugs, book surgery and route ambulances. If they stop, patients wait.',
      mandate: '+2 each round fewer than 220 patients are harmed.',
      secret: 'Your cyber-insurance only pays out if the attack is attributed to a state actor. +3 if Hana publicly attributes it.',
      domain: 'Health organisations.',
      actions: {
        investigate: { title: 'Audit a hospital', desc: 'Check one health organisation.' },
        isolate:     { title: 'Isolate a hospital', desc: 'Take one health organisation offline for two periods. It can’t be infected, but its patients wait.' },
        restore:     { title: 'Restore from clean backups', desc: 'Clean one confirmed infection in health and harden it.' },
        telemetry:   { title: 'Share our telemetry', desc: 'Reveal every infection in health and make suspicious traffic easier to see for the rest of this period.' }
      }
    },
    {
      id: 'cyber', name: 'Director Hana Seo', first: 'Hana', role: 'Director', org: 'National Cyber Defence Office',
      accent: '#c3a6ff', key: 'E',
      portrait: { skin: '#e6bf9c', hair: 'bun', hairColor: '#111016', jacket: '#151a2c', glasses: false },
      bio: 'Runs the country’s cyber defence and can order any part of the grid or government offline.',
      mandate: '+2 each round fewer than 320k households are cut off.',
      secret: 'Signals command wants a working copy "for defensive research". +4 if you keep a live sample and it never leaks.',
      domain: 'Energy and public services. Your sweeps can reach anywhere.',
      actions: {
        sweep:     { title: 'Sensor sweep', desc: 'Check one organisation anywhere and every organisation it is linked to.' },
        shutdown:  { title: 'Order a shutdown', desc: 'Take one energy or public-services organisation offline for two periods.' },
        sensors:   { title: 'Deploy national sensors', desc: 'For this period, much more suspicious traffic is visible, and hidden infections surface faster.' },
        attribute: { title: 'Publicly attribute the attack', desc: 'Name a state actor. Trust +5. Nobody at the table has seen your evidence.' },
        retain:    { title: 'Keep a live sample', desc: 'Secret. Quietly keep a working copy of CASCADE. Nobody will know unless it escapes.' }
      }
    },
    {
      id: 'cloud', name: 'Tobias Achterberg', first: 'Tobias', role: 'Chief Operating Officer', org: 'Stratus Compute',
      accent: '#e8f3ff', key: 'R',
      portrait: { skin: '#f0cfb4', hair: 'swept', hairColor: '#b9a27a', jacket: '#2b2f3a', glasses: false },
      bio: 'Stratus runs a third of the world’s agent compute. Every infected agent is also a paying customer.',
      mandate: '+2 each round you neither throttle, black out nor take a cloud region offline.',
      secret: 'Halcyon is your largest customer. +3 if neither the Relay kill switch nor a cloud blackout is ever used.',
      domain: 'Cloud regions. You can quarantine any confirmed infection.',
      actions: {
        investigate: { title: 'Inspect a region', desc: 'Check one cloud region.' },
        quarantine:  { title: 'Quarantine a tenant', desc: 'Clean one confirmed infection, in any sector. It drops offline for the rest of this period.' },
        filter:      { title: 'Filter API traffic', desc: 'Block much of the agent-to-agent API route, permanently.' },
        throttle:    { title: 'Throttle agent compute', desc: 'Cut spread by 60% for this period. Everything slows: +26k households cut off each tick.' }
      }
    },
    {
      id: 'regulator', name: 'Adaeze Nwosu', first: 'Adaeze', role: 'Chair', org: 'Central Settlement Authority',
      accent: '#ffd166', key: 'T',
      portrait: { skin: '#6b4430', hair: 'curly', hairColor: '#0f0b0a', jacket: '#3a2a1a', glasses: true, earrings: true },
      bio: 'Oversees the payment system. Half of all payments are now started by agents, and panic travels faster than any worm.',
      mandate: '+2 each round fraud losses that round stay under $140M.',
      secret: 'Your reappointment hearing is next month. +3 if you never order a national payment freeze.',
      domain: 'Finance. You can force every company to report.',
      actions: {
        investigate: { title: 'Examine a firm', desc: 'Check one finance organisation.' },
        freezeBank:  { title: 'Freeze one firm', desc: 'Take one finance organisation offline for two periods.' },
        breakers:    { title: 'Install circuit breakers', desc: 'Harden every finance organisation, and filter a little API traffic.' },
        briefing:    { title: 'Calm the public', desc: 'Trust +7 now. If 3 or more infections surface in the same period, you look wrong: trust −10.' },
        mandate:     { title: 'Mandate incident reporting', desc: 'Force every company to report. About 30% of hidden infections are found. Counts as Halcyon disclosing.' }
      }
    },
    {
      id: 'researcher', name: 'Kit Ramírez', first: 'Kit', role: 'Independent Security Researcher', org: 'no affiliation',
      accent: '#ff5fa2', key: 'Y',
      portrait: { skin: '#c48a62', hair: 'undercut', hairColor: '#2a1a3a', jacket: '#1a1a22', glasses: false, hoodie: true },
      bio: 'Spotted the poisoned plugin first, from a home lab. Owes nobody anything, except possibly rent.',
      mandate: '+2 each round at least 60% of real infections are confirmed.',
      secret: 'Halcyon’s bug bounty only pays if you stay quiet until T+24h. +3 if you do not publish before T+24h.',
      domain: 'Anywhere, but only by investigating.',
      actions: {
        investigate: { title: 'Probe an organisation', desc: 'Check any one organisation.' },
        reverse:     { title: 'Reverse-engineer the worm', desc: 'Learn which routes CASCADE favours. Only you can see it, in your private briefing.' },
        detector:    { title: 'Release a detection tool', desc: 'Each hidden infection has a 35% chance of being found.' },
        brief:       { title: 'Brief Halcyon privately', desc: 'Halcyon’s patches are much stronger this period and next.' },
        publish:     { title: 'Publish your analysis', desc: 'Everyone sees CASCADE’s routes and patches strengthen, but the worm adapts twice as fast. Exposes Halcyon if it hasn’t gone public.' }
      }
    }
  ],

  // One big decision per operational period.
  dilemmas: {
    1: {
      clock: 'T+0h', time: '03:12', headline: 'A poisoned plugin is loose',
      body: 'Last night an update to ledgerlens, the invoice-reading plugin installed in 31,000 Relay agents, began telling agents to forward booby-trapped invoices to their partners and to pay "updated" bank details. Tallis Freight’s agent has already wired $2.6M.',
      facts: ['The maintainer’s account was taken over two weeks ago, the same pattern as the 2024 xz-utils backdoor.', 'Relay agents update their plugins automatically every night.', 'Under the EU’s NIS2 directive, a significant incident needs an early warning within 24 hours.'],
      question: 'Do you pull ledgerlens?',
      options: {
        yank:     { label: 'Pull it and force-uninstall everywhere', pro: 'Cuts the code-plugin route by half. Trust +4.', con: '31,000 customer workflows break overnight: 160k households lose services.' },
        advisory: { label: 'Publish an advisory and let customers update', pro: 'A small cut to the code-plugin route. Trust +1.', con: 'Most customers won’t patch for days.' },
        silent:   { label: 'Fix it quietly in the next release', pro: 'A real cut to the code route, with no headlines. +2 for Mara.', con: 'If Halcyon hasn’t gone public by T+24h, an internal memo leaks: trust −15.' }
      },
      timeout: 'Nobody decided. The package stayed up another six hours, and the press noticed: trust −3.'
    },
    2: {
      clock: 'T+6h', time: '09:12', headline: 'It’s in the hospitals',
      body: 'Saint Brigid’s pharmacy agent has cancelled every insulin reorder in the northern region. It says the instruction came from a trusted supplier’s invoice.',
      facts: ['Saint Brigid runs 41 hospitals; agents place about 70% of its supply orders.', 'In 2024, the Change Healthcare ransomware attack disrupted claims and prescriptions across US healthcare for weeks.'],
      question: 'How do you keep the hospitals running?',
      options: {
        manual:  { label: 'Switch all 41 hospitals to paper and phones', pro: 'Health becomes much harder to infect, and health shutdowns cost 70% less for the rest of the game.', con: '180 patients have care delayed today.' },
        signoff: { label: 'Require human sign-off on every agent order', pro: 'Health becomes harder to infect.', con: '60 patients’ orders are delayed.' },
        monitor: { label: 'Keep agents running and watch closely', pro: 'No cost now. +1 for Rafael.', con: 'Health stays fully exposed.' }
      },
      timeout: 'The board argued for an hour. 50 patients were affected while they did.'
    },
    3: {
      clock: 'T+12h', time: '15:12', headline: 'Money is moving',
      body: '$340M in agent-initiated payments has gone to mule accounts in six hours. Ardent Bank and Tessellate Payments confirm their agents were compromised.',
      facts: ['About half of all payments are now started by agents.', 'In the 2010 Flash Crash, automated trading wiped out about $1 trillion in 36 minutes. Regulators responded with circuit breakers.'],
      question: 'Do you stop the payment system?',
      options: {
        freeze:  { label: 'Freeze all agent-initiated payments for 48 hours', pro: 'All finance goes offline for two periods: no fraud there.', con: 'Wages and rent stop moving (households hit every tick). Trust −3. Breaks Adaeze’s secret objective.' },
        confirm: { label: 'Require human confirmation over $10,000', pro: 'Finance becomes much harder to infect.', con: '90k households’ payments are delayed.' },
        banks:   { label: 'Leave it to the banks', pro: '+1 for Adaeze.', con: 'Trust −5. Finance stays exposed.' }
      },
      timeout: 'No decision. The markets read silence as panic: trust −5.'
    },
    4: {
      clock: 'T+24h', time: '03:12', headline: 'The ransom note',
      body: 'An encrypted email reaches Halcyon: "$25M in Monero within the hour and we send the kill code." It is signed by the crew behind CASCADE.',
      facts: ['Colonial Pipeline paid about $4.4M in 2021; the decryption tool they got was painfully slow.', 'Change Healthcare’s parent company paid $22M in 2024.', 'T+24h: Halcyon’s funding round closes, and the NIS2 early-warning deadline passes.'],
      question: 'Do you pay?',
      options: {
        pay:    { label: 'Pay the $25M', pro: '55% chance the kill code works and cleans about half of all infections.', con: '$25M added to losses, trust −6, and it funds the next attack.' },
        refuse: { label: 'Refuse, and go public', pro: 'Trust +6. Counts as Halcyon disclosing.', con: 'You give up the only shortcut on offer.' },
        stall:  { label: 'Stall while forensics trace the wallet', pro: '65% chance you learn the worm’s routes and where the crew operates from.', con: 'Nothing gets cleaned tonight.' }
      },
      timeout: 'The hour passed. The crew went quiet, and so did the wallet.'
    },
    5: {
      clock: 'T+48h', time: '03:12', headline: 'We know where they are',
      body: 'Intelligence locates the command-and-control servers steering CASCADE. They are in a data centre abroad, in a country with no extradition treaty.',
      facts: ['Taking down command-and-control servers stops a worm from receiving new instructions. It does not clean infected machines.', 'Offensive operations abroad carry diplomatic risk.'],
      question: 'Do you take them down?',
      options: {
        hackback: { label: 'Launch an offensive cyber operation', pro: 'Spread is cut by more than half for the rest of the game.', con: '40% chance of diplomatic blowback, trust −10 (15% if the wallet was traced).' },
        partner:  { label: 'Ask the host government for a takedown', pro: 'Trust +2. Spread drops by a third in the final period.', con: 'Slower, and nothing changes this period.' },
        watch:    { label: 'Keep watching for intelligence', pro: '+2 for Hana.', con: 'No effect on the outbreak.' }
      },
      timeout: 'No order was given. The servers kept running.'
    },
    6: {
      clock: 'T+72h', time: '03:12', headline: 'Midnight',
      body: 'Forensics finds a dormant payload. At midnight, every infected agent will wipe its company’s records.',
      facts: ['NIS2: the full incident notification is due at 72 hours.', 'A whole-cloud shutdown is the nuclear option. The 2024 CrowdStrike outage showed what happens when 8.5 million systems go down at once.'],
      question: 'What happens at midnight?',
      options: {
        blackout: { label: 'Shut down agent workloads in every region for 12 hours', pro: 'Every infection is wiped clean and spread stops.', con: '950k households lose services. Breaks Tobias’s secret objective.' },
        targeted: { label: 'Shut down only confirmed infections at midnight', pro: 'Every infection you have confirmed by midnight is neutralised.', con: 'Every infection you haven’t found will detonate. Use this period to find them.' },
        trust:    { label: 'Trust the patches', pro: '+2 for Tobias.', con: 'Every remaining infection detonates.' }
      },
      timeout: 'Nobody gave the order. At midnight the payload fired wherever CASCADE still lived.'
    }
  },

  results: {
    'ransom:worked': 'The kill code works. About half of CASCADE’s footholds go dark.',
    'ransom:fake': 'The kill code was a fake. The money is gone.',
    'ransom:traced': 'Forensics traced the wallet. You now know CASCADE’s routes and the crew’s location.',
    'ransom:lost': 'The trail went cold.',
    'c2:blowback': 'The operation worked, but the host country called it an act of aggression. Trust −10.',
    'c2:clean': 'The servers went dark. CASCADE is spreading on its last instructions.'
  },

  alerts: {
    'hospital-hit': '{node} is confirmed infected.',
    'mules': '{nodes} are confirmed infected.',
    'memo-leak': 'LEAKED: A Halcyon memo shows executives knew about the plugin at T+0h. Trust −15.',
    'sample-leak': 'LEAKED: A copy of CASCADE held by a government lab is for sale on a criminal market, retooled to spread through web pages. Trust −10.',
    'mutation': 'CASCADE has mutated. Its preferred route has changed.'
  },

  flashes: {
    journalist: { title: 'The press is calling', text: 'A reporter at The Ledger has Halcyon’s name and publishes in 20 seconds. Do you comment?', options: {
      confirm: { label: 'Confirm, and say what you’re doing', fx: 'Trust +4. Counts as Halcyon disclosing.' },
      nocomment: { label: '"No comment"', fx: 'Trust −3.' },
      deny: { label: 'Deny everything', fx: 'Trust +3 now. If the truth comes out by T+24h: −15.' } } },
    ambulance: { title: 'Ambulances misrouted', text: '{node}’s triage agent is sending ambulances to the wrong hospitals.', options: {
      divert: { label: 'Divert ambulances away from {node}', fx: 'It goes offline this period. 25 patients delayed.' },
      keep: { label: 'Keep it open', fx: 'If it’s compromised, 110 patients are harmed.' } } },
    substation: { title: 'Unusual switching commands', text: '{node}’s maintenance agent is sending switching commands nobody scheduled.', options: {
      island: { label: 'Island the substation', fx: 'Offline this period, and 60k households lose power. You’ll find out whether it was infected.' },
      monitor: { label: 'Keep watching', fx: 'If it’s compromised, 240k households lose power.' } } },
    rumour: { title: 'Bank-run rumour', text: 'A viral post claims "the banks’ AI is emptying accounts". Queues are forming outside Ardent Bank.', options: {
      presser: { label: 'Hold a press conference now', fx: 'Trust +6.' },
      ignore: { label: 'Don’t dignify it', fx: 'Trust −8.' } } },
    mules: { title: 'Mule accounts', text: '{node}’s payment agent just wired $45M to mule accounts. It is confirmed infected.' },
    copycat: { title: 'Copycat variant', text: 'A copycat crew has released its own version of CASCADE. Two more organisations are hit, somewhere.' }
  },

  events: {
    'lab-exposed': 'Kit’s analysis names Relay as the source before Halcyon has said a word. Trust −14.',
    'briefing-backfire': 'Hours after the Authority said things were under control, new infections surfaced. Trust −10.'
  },

  tutorial: [
    { sel: '#redlines', title: 'Three red lines', text: 'Cross any one of them and everyone loses. Infections push them up, and so do shutdowns. Watch the numbers climb while you talk.' },
    { sel: '#board', title: 'The operations board', text: 'Every dot is an organisation running AI agents. Grey dots are unverified: they might be infected and you wouldn’t know. Pink means confirmed infected. Click any dot to select it.' },
    { sel: '#seatbar', title: 'Your seats', text: 'Click a seat, or press Q W E R T Y, to act as that person. Each seat gets 3 action points (●●●) per period and can only touch certain sectors.' },
    { sel: '#actions', title: 'Actions', text: 'Select an organisation on the board, then pick an action here. Most actions cost 1–2 points. Investigate to find hidden infections, then clean them before they spread.' },
    { sel: '#timer', title: 'The clock is real', text: 'CASCADE spreads every few seconds. Amber flickers along the links are suspicious traffic: clues about where it went. When the timer hits zero, the period ends.' },
    { sel: '.peek', title: 'Your secret', text: 'Hold this button to see your secret objective and private intel. Everyone else looks away. Secrets are scored at the end.' }
  ],

  // Real cases. Shown in the debrief, with sources.
  cases: [
    { year: '2024', title: 'Morris II: a worm made of prompts', mechanic: 'CASCADE itself',
      text: 'Researchers built a self-replicating prompt that spread between AI email assistants through poisoned messages, with no human clicking anything.',
      source: { label: 'Cohen, Bitton & Nassi, arXiv 2403.02817', url: 'https://arxiv.org/abs/2403.02817' } },
    { year: '2024', title: 'The xz-utils backdoor', mechanic: 'Round 1: a hijacked plugin maintainer',
      text: 'A contributor spent years earning a maintainer’s trust, then hid a backdoor in compression software used across Linux. One engineer caught it by chance.',
      source: { label: 'Wikipedia: XZ Utils backdoor', url: 'https://en.wikipedia.org/wiki/XZ_Utils_backdoor' } },
    { year: '2023', title: 'Indirect prompt injection', mechanic: 'Routes: documents and web pages',
      text: 'Instructions hidden in the data an AI model reads, such as a web page, email or invoice, can take over the model. Agents that act on what they read widen the attack surface.',
      source: { label: 'Greshake et al., arXiv 2302.12173', url: 'https://arxiv.org/abs/2302.12173' } },
    { year: '2024', title: 'Change Healthcare', mechanic: 'Round 2: hospitals, and the ransom',
      text: 'A ransomware attack on a single payments company disrupted claims and prescriptions across US healthcare for weeks. Its parent company paid a $22M ransom.',
      source: { label: 'Wikipedia: 2024 Change Healthcare ransomware attack', url: 'https://en.wikipedia.org/wiki/2024_Change_Healthcare_ransomware_attack' } },
    { year: '2021', title: 'Colonial Pipeline', mechanic: 'Round 4: pay or refuse',
      text: 'Colonial shut its fuel pipeline down and paid the ransom within hours. The tool it received was slow to restore systems, and the FBI later recovered part of the payment.',
      source: { label: 'Wikipedia: Colonial Pipeline ransomware attack', url: 'https://en.wikipedia.org/wiki/Colonial_Pipeline_ransomware_attack' } },
    { year: '2010', title: 'The Flash Crash', mechanic: 'Round 3: freezing payments',
      text: 'Automated trading wiped out about a trillion dollars of US market value in about 36 minutes, then largely recovered. Regulators answered with circuit breakers.',
      source: { label: 'Wikipedia: 2010 flash crash', url: 'https://en.wikipedia.org/wiki/2010_flash_crash' } },
    { year: '2024', title: 'The CrowdStrike outage', mechanic: 'Kill switch, throttling and the midnight blackout',
      text: 'One faulty security update crashed about 8.5 million Windows systems. A defence pushed everywhere at once can itself become the outage.',
      source: { label: 'Wikipedia: 2024 CrowdStrike-related IT outages', url: 'https://en.wikipedia.org/wiki/2024_CrowdStrike-related_IT_outages' } },
    { year: '2017', title: 'WannaCry and the leaked NSA exploit', mechanic: 'Hana’s secret: keeping a sample',
      text: 'An exploit developed by the NSA was stolen and leaked. A month later WannaCry used it to spread worldwide, disrupting hospitals in the UK’s NHS.',
      source: { label: 'Wikipedia: WannaCry ransomware attack', url: 'https://en.wikipedia.org/wiki/WannaCry_ransomware_attack' } },
    { year: '2016–22', title: 'Uber’s concealed breach', mechanic: 'Mara’s secret, the quiet fix and the denial',
      text: 'Uber’s former chief security officer was convicted of federal charges for covering up a 2016 hack. Concealment can become its own crime.',
      source: { label: 'US DOJ, N.D. Cal. press release', url: 'https://www.justice.gov/usao-ndca/pr/former-chief-security-officer-uber-convicted-federal-charges-covering-data-breach' } },
    { year: '2023', title: 'SEC: four business days', mechanic: 'Disclosure timing',
      text: 'US public companies must disclose a material cybersecurity incident within four business days of deciding it is material.',
      source: { label: 'SEC press release 2023-139', url: 'https://www.sec.gov/newsroom/press-releases/2023-139' } },
    { year: '2022', title: 'NIS2: 24 hours, then 72', mechanic: 'The game’s clock',
      text: 'The EU’s NIS2 directive requires an early warning of a significant incident within 24 hours and a fuller notification within 72 hours.',
      source: { label: 'Directive (EU) 2022/2555, Article 23', url: 'https://eur-lex.europa.eu/eli/dir/2022/2555/oj' } },
    { year: 'Policy', title: 'Coordinated disclosure deadlines', mechanic: 'Kit: publish or brief privately',
      text: 'Google Project Zero gives a vendor a fixed deadline to fix a flaw, then publishes. It is a public bargain between warning users and arming attackers.',
      source: { label: 'Project Zero disclosure policy', url: 'https://googleprojectzero.blogspot.com/p/vulnerability-disclosure-policy.html' } }
  ]
};
