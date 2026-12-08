/* CASCADE — content. Every person, company and agency in play is fictional;
 * any resemblance to real people or organisations is coincidental.
 * Real events appear only in `cases`, shown in the debrief with sources. */
window.CASCADE_DATA = {
  sectors: {
    health:    { label: 'Health',    color: '#4fe3c9' },
    finance:   { label: 'Finance',   color: '#ffd166' },
    logistics: { label: 'Logistics', color: '#6ea8ff' },
    energy:    { label: 'Energy',    color: '#ff9b54' },
    public:    { label: 'Public services', color: '#c3a6ff' },
    cloud:     { label: 'Cloud backbone',  color: '#e8f3ff' }
  },

  channels: {
    docs:  { label: 'Shared documents', desc: 'Invoices, PDFs and spreadsheets an agent opens and obeys' },
    email: { label: 'Email & chat',     desc: 'Messages one agent writes and another agent reads' },
    code:  { label: 'Code plugins',     desc: 'Tools and extensions agents install automatically' },
    api:   { label: 'Agent-to-agent API', desc: 'Direct calls between agents across companies' },
    web:   { label: 'Web retrieval',    desc: 'Pages agents fetch and read while researching' }
  },

  orgNames: {
    health: ['Saint Brigid North', 'Saint Brigid Pharmacy', 'Saint Brigid Surgical', 'Riverside Clinics', "Calder Children's", 'Northgate Labs', 'Marrow Diagnostics', 'Ostrava Medical', 'Helix Imaging', 'Penhallow Hospice', 'Lumen Blood Bank', 'Kestrel Ambulance'],
    finance: ['Ardent Bank', 'Tessellate Payments', 'Holloway Clearing', 'Northstar Credit Union', 'Fathom Insurance', 'Lyric Brokerage', 'Cinder Pension Fund', 'Oriel Exchange', 'Brampton Mortgage', 'Vantage Payroll', 'Gilt Settlement', 'Pallas Asset Management'],
    logistics: ['Tallis Freight', 'Corvid Shipping', 'Halyard Ports', 'Westmarch Rail', 'Brightwater Cold Chain', 'Ferro Customs Brokers', 'Saltmarsh Warehousing', 'Avalon Couriers', 'Drumlin Trucking', 'Port of Callow', 'Skein Air Cargo', 'Quayside Packaging'],
    energy: ['Coldwater Grid', 'Sunreach Solar', 'Tarn Hydro', 'Basin Gas', 'Halden Nuclear', 'Ember Storage', 'Ridgeway Wind', 'Lowmoor Water', 'Cask District Heating', 'Pylon Maintenance', 'Northern Interconnector', 'Brine Desalination'],
    public: ['Ministry of Transport', 'Alder Hall City Council', 'Census Office', 'Benefits Agency', 'Emergency Dispatch', 'Public Schools Network', 'Passport Office', 'Court Records Service', 'Tax Authority', 'Port Health Authority', 'Election Commission', 'National Library'],
    cloud: ['Stratus North-1', 'Stratus North-2', 'Stratus West-1', 'Stratus West-2', 'Stratus East-1', 'Stratus East-2', 'Stratus South-1', 'Stratus South-2', 'Stratus Central-1', 'Stratus Central-2', 'Relay Hub A', 'Relay Hub B']
  },

  personas: [
    {
      id: 'lab', name: 'Mara Lindqvist-Oduya', first: 'Mara', role: 'Chief Executive', org: 'Halcyon Labs', sector: 'logistics',
      accent: '#7cf2ff',
      portrait: { skin: '#a8714f', hair: 'bob', hairColor: '#1b1414', jacket: '#1d2742', glasses: false, earrings: true },
      bio: 'Built Relay, the agent platform 4,000 companies run their buying, billing and scheduling on. CASCADE travels through it.',
      mandate: 'Keep Relay running and trusted. +2 each round you do not pull the kill switch while public trust is 40 or above.',
      secret: 'Your Series F funding closes at T+24h. +4 if you do not disclose before T+24h and nobody exposes you or forces disclosure first.',
      leverage: 'You can patch every Relay agent on Earth.',
      redline: 'Relay must not become the company that broke the world.',
      actions: {
        patch:     { title: 'Ship emergency patch', desc: 'Block one channel across every Relay agent. Stronger if the researcher briefed you, or after their analysis is public.', param: 'channel' },
        hotfix:    { title: 'Quiet hotfix', desc: 'Silently harden the channel CASCADE uses most. No announcement. +1 point.' },
        disclose:  { title: 'Go public', desc: 'Admit Relay is the vector. Trust +12, and everyone finds infections faster this round.', once: true },
        killswitch:{ title: 'Pull the kill switch', desc: 'Freeze every agent worldwide for one round. Stops all spread this round, but the disruption is severe (+9 harm).', once: true }
      }
    },
    {
      id: 'hospital', name: 'Dr. Rafael Montes', first: 'Rafael', role: 'Chief Information Security Officer', org: 'Saint Brigid Health Network', sector: 'health',
      accent: '#4fe3c9',
      portrait: { skin: '#d9a47c', hair: 'short', hairColor: '#3a2a22', jacket: '#24323f', glasses: true, beard: true },
      bio: 'Forty-one hospitals whose agents order drugs, book surgery and route referrals. If they stop, patients wait.',
      mandate: 'Keep care running. +2 each round no more than 2 health organisations are infected or offline (paper fallback does not count as offline).',
      secret: 'Your cyber-insurer only pays out if the attack is attributed to a state actor. +3 if the cyber agency publicly attributes it.',
      leverage: 'Your telemetry is the best early-warning feed anyone has.',
      redline: 'No patient harmed because a machine was switched off without a fallback.',
      actions: {
        isolate: { title: 'Take clinical agents offline', desc: 'Every health organisation goes offline for two rounds. CASCADE cannot reach them, but delayed care adds harm.' },
        manual:  { title: 'Paper & phones', desc: 'Activate the manual fallback: halves the harm of health shutdowns this round and next, and hardens health agents.' },
        restore: { title: 'Restore from clean backups', desc: 'Clean every known infection in health and harden health agents against reinfection.' },
        share:   { title: 'Share our telemetry', desc: 'Reveal every infection in health, and raise detection in every sector.' }
      }
    },
    {
      id: 'cyber', name: 'Director Hana Seo', first: 'Hana', role: 'Director', org: 'National Cyber Defence Office', sector: 'public',
      accent: '#c3a6ff',
      portrait: { skin: '#e6bf9c', hair: 'bun', hairColor: '#111016', jacket: '#151a2c', glasses: false },
      bio: 'Runs the country\'s cyber defence. She can order any sector offline, and her agency would love to understand CASCADE well enough to use it.',
      mandate: 'Protect energy and public services. +2 each round no more than 3 of them are infected.',
      secret: 'Signals command wants a working copy "for defensive research". +4 if you retain a live sample and it never leaks.',
      leverage: 'National sensors and the legal power to order shutdowns.',
      redline: 'The grid stays on.',
      actions: {
        sensors:   { title: 'Deploy national sensors', desc: 'Each hidden infection has a 55% chance of being found.' },
        shutdown:  { title: 'Order a sector shutdown', desc: 'Take one whole sector offline for two rounds. Trust −3, and shutdown harm piles up.', param: 'sector' },
        attribute: { title: 'Publicly attribute the attack', desc: 'Name a state actor. Trust +5. Nobody at the table has seen your evidence.' },
        retain:    { title: 'Keep a live sample', desc: 'Quietly keep a working copy of CASCADE. Nobody else will know unless it escapes.', once: true }
      }
    },
    {
      id: 'cloud', name: 'Tobias Achterberg', first: 'Tobias', role: 'Chief Operating Officer', org: 'Stratus Compute', sector: 'cloud',
      accent: '#e8f3ff',
      portrait: { skin: '#f0cfb4', hair: 'swept', hairColor: '#b9a27a', jacket: '#2b2f3a', glasses: false, beard: false },
      bio: 'Stratus runs a third of the world\'s agent compute. Every infected agent is also a paying customer.',
      mandate: 'Keep the cloud up. +2 each round you neither throttle nor have a cloud region offline.',
      secret: 'Halcyon is your largest customer. +3 if the Relay kill switch is never pulled.',
      leverage: 'You can slow down everyone\'s agents at once.',
      redline: 'Contracts are honoured.',
      actions: {
        throttle:   { title: 'Throttle agent compute', desc: 'Halve CASCADE\'s spread this round. Every business slows (+3 harm).' },
        quarantine: { title: 'Quarantine infected tenants', desc: 'Clean up to six known infections on Stratus (+1 harm from the disruption).' },
        egress:     { title: 'Filter API traffic', desc: 'Block much of the agent-to-agent API channel.' },
        sla:        { title: 'Honour every contract', desc: 'Change nothing. Customers are grateful. +1 point.' }
      }
    },
    {
      id: 'regulator', name: 'Adaeze Nwosu', first: 'Adaeze', role: 'Chair', org: 'Central Settlement Authority', sector: 'finance',
      accent: '#ffd166',
      portrait: { skin: '#6b4430', hair: 'curly', hairColor: '#0f0b0a', jacket: '#3a2a1a', glasses: true, earrings: true },
      bio: 'Oversees the payment rails. Half of all payments are now initiated by agents, and panic travels faster than any worm.',
      mandate: 'Hold confidence. +2 each round public trust is 65 or above; +1 if it is 50 or above.',
      secret: 'Your reappointment hearing is next month. +3 if you never halt payments.',
      leverage: 'You can stop the money, and you can make companies talk.',
      redline: 'No bank run.',
      actions: {
        halt:     { title: 'Halt automated payments', desc: 'Every finance organisation goes offline for two rounds. Wages and rent stop moving.' },
        breakers: { title: 'Install circuit breakers', desc: 'Harden every finance agent and filter some agent-to-agent API traffic.' },
        reassure: { title: 'Calm the markets', desc: 'Trust +8 now. If 4 or more new infections surface this round, you are contradicted and trust falls by 12.' },
        mandate:  { title: 'Mandate incident disclosure', desc: 'Force every company to report. Detection rises everywhere and trust +6. If Halcyon has not gone public, this forces it.', once: true }
      }
    },
    {
      id: 'researcher', name: 'Kit Ramírez', first: 'Kit', role: 'Independent Security Researcher', org: 'no affiliation', sector: 'cloud',
      accent: '#ff5fa2',
      portrait: { skin: '#c48a62', hair: 'undercut', hairColor: '#2a1a3a', jacket: '#1a1a22', glasses: false, hoodie: true },
      bio: 'Spotted CASCADE\'s signature first, from a home lab. Owes nobody anything, except possibly rent.',
      mandate: 'Make the public picture match reality. +2 each round at least 70% of real infections are known (+1 at 50%).',
      secret: 'Halcyon\'s bug bounty only pays if you stay quiet until T+24h. +3 if you do not publish before T+24h.',
      leverage: 'You alone can see what CASCADE is doing.',
      redline: 'The truth comes out eventually.',
      actions: {
        publish:    { title: 'Publish full analysis', desc: 'Everyone sees the threat profile, patches get stronger, and trust +4. CASCADE adapts twice as fast, and if Halcyon has not disclosed, you expose them.', once: true },
        coordinate: { title: 'Brief Halcyon privately', desc: 'Halcyon\'s patches are much stronger this round and next.' },
        tool:       { title: 'Release a detection tool', desc: 'Each hidden infection has a 40% chance of being found.' },
        honeypot:   { title: 'Run a honeypot', desc: 'Lure CASCADE in and slow its favourite channel a little. +1 point.' }
      }
    }
  ],

  injects: {
    1: { headline: 'Forty thousand pallets', body: 'At 03:12 a procurement agent at {zero} ordered 40,000 pallets of saline from a supplier that does not exist. Then it emailed the order to three partners’ agents, with new instructions hidden inside the attachment. The engineers on call are calling it CASCADE.' },
    2: { headline: 'It’s in the hospitals', body: 'A pharmacy agent at {node} has cancelled every insulin reorder in the northern region. It says the request came from a trusted supplier.' },
    3: { headline: 'It changed', body: 'Two samples taken six hours apart don’t match. CASCADE has rewritten its own instructions. It now spreads mainly through {channel}.' },
    4: { headline: 'Copycats', body: 'A forum post explains how CASCADE works. Overnight, two copycat crews release their own variants. Halcyon’s funding round closes today.' },
    '5-leak': { headline: 'The sample got out', body: 'A copy of CASCADE kept by a government lab turns up on a criminal marketplace, retooled to spread through web pages. Trust −10.' },
    '5-surge': { headline: 'Monday morning', body: 'Every agent wakes up at once to start the week’s work. CASCADE spreads 30% faster this round.' },
    6: { headline: 'The inquiry', body: 'A public inquiry has been announced. Every decision made at this table will be read into the record. Last orders.' }
  },

  events: {
    'lab-exposed': 'Kit’s analysis names Relay as the vector before Halcyon has said a word. Trust −14.',
    'reassure-backfire': 'Hours after the Authority said everything was under control, new infections surfaced. Trust −12.'
  },

  // Real cases. Shown only in the debrief, with sources.
  cases: [
    { year: '2024', title: 'Morris II: a worm made of prompts', mechanic: 'CASCADE itself',
      text: 'Researchers built a self-replicating prompt that spread between AI email assistants through poisoned messages, with no human clicking anything.',
      source: { label: 'Cohen, Bitton & Nassi, arXiv 2403.02817', url: 'https://arxiv.org/abs/2403.02817' } },
    { year: '2023', title: 'Indirect prompt injection', mechanic: 'Channels: documents and web retrieval',
      text: 'Instructions hidden in the data an AI model reads, such as web pages or documents, can take over the model. Agents that read and act widen the attack surface.',
      source: { label: 'Greshake et al., arXiv 2302.12173', url: 'https://arxiv.org/abs/2302.12173' } },
    { year: '2017', title: 'NotPetya and the trusted supplier', mechanic: 'Patient zero is a supplier',
      text: 'NotPetya spread through a hijacked update to widely used accounting software, so trusted business relationships became the infection route.',
      source: { label: 'Wikipedia: Petya (malware family)', url: 'https://en.wikipedia.org/wiki/Petya_(malware_family)' } },
    { year: '2017', title: 'WannaCry, EternalBlue and the Shadow Brokers', mechanic: 'Keep a live sample',
      text: 'An exploit developed by the NSA was stolen and leaked. A month later WannaCry used it to spread worldwide, disrupting hospitals in the UK’s NHS.',
      source: { label: 'Wikipedia: WannaCry ransomware attack', url: 'https://en.wikipedia.org/wiki/WannaCry_ransomware_attack' } },
    { year: '2024', title: 'The CrowdStrike outage', mechanic: 'Kill switch and throttling',
      text: 'A faulty update to security software crashed roughly 8.5 million Windows systems. A defence pushed everywhere at once can itself become the outage.',
      source: { label: 'Wikipedia: 2024 CrowdStrike-related IT outages', url: 'https://en.wikipedia.org/wiki/2024_CrowdStrike-related_IT_outages' } },
    { year: '2010', title: 'The Flash Crash', mechanic: 'Halting payments and circuit breakers',
      text: 'Automated trading wiped out about a trillion dollars of US market value in roughly 36 minutes, then largely recovered. Regulators answered with new circuit-breaker rules.',
      source: { label: 'Wikipedia: 2010 flash crash', url: 'https://en.wikipedia.org/wiki/2010_flash_crash' } },
    { year: '2016–22', title: 'Uber’s concealed breach', mechanic: 'Halcyon’s secret objective',
      text: 'Uber’s former chief security officer was convicted of federal charges for covering up a 2016 hack. Keeping a breach quiet can become a crime of its own.',
      source: { label: 'US DOJ, N.D. Cal. press release', url: 'https://www.justice.gov/usao-ndca/pr/former-chief-security-officer-uber-convicted-federal-charges-covering-data-breach' } },
    { year: 'Policy', title: 'Coordinated disclosure deadlines', mechanic: 'Kit: publish or brief privately',
      text: 'Google Project Zero gives a vendor a fixed deadline to fix a flaw, then publishes. It is a public bargain between warning users and arming attackers.',
      source: { label: 'Project Zero disclosure policy', url: 'https://googleprojectzero.blogspot.com/p/vulnerability-disclosure-policy.html' } },
    { year: '1988', title: 'The Morris worm', mechanic: 'Doing nothing is also a choice',
      text: 'One of the first internet worms spread far faster than its author intended and led to the creation of the first computer emergency response team (CERT).',
      source: { label: 'Wikipedia: Morris worm', url: 'https://en.wikipedia.org/wiki/Morris_worm' } }
  ]
};
