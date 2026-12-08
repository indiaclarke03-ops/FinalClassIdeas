# CASCADE: concept (v3)

*Six people. One AI-agent worm. Seventy-two hours on a live clock.*

## One-line pitch

A poisoned update to a popular AI-agent plugin starts telling agents to forward booby-trapped invoices to every company they deal with. Six decision makers have 72 hours to find it, contain it and make the calls nobody wants to make. They must do it before fraud, patient harm or blackouts cross a red line, and each of them is quietly protecting something of their own.

## Why this risk, and why it is realistic

Companies are giving AI agents real authority: buying, paying, scheduling, writing code. Those agents read each other's output. That opens a new kind of risk: a worm that spreads not through a software bug but through **instructions inside ordinary content**. Every step of the scenario is built from something that has already happened:

| In the game | The real thing |
|---|---|
| A hijacked plugin maintainer ships the poison | The xz-utils backdoor (2024): a contributor spent years earning trust |
| Instructions hidden in invoices, documents and web pages | Indirect prompt injection (Greshake et al., 2023); Morris II self-replicating prompts (2024) |
| Hospitals lose their systems; paper fallback | Change Healthcare (2024) |
| The ransom decision | Colonial Pipeline paid $4.4M (2021) |
| Agent payments cascade | The 2010 Flash Crash |
| A fix that breaks everything | The CrowdStrike outage (2024) |
| A government keeps a sample and it leaks | WannaCry and the leaked NSA exploit (2017) |
| Covering up a breach | Uber's concealed breach (2016) |
| Disclosure clocks | SEC four-business-day rule; NIS2's 24-hour early warning; coordinated-disclosure deadlines |

The debrief shows all twelve cases with sources and marks the ones your table actually ran into.

## Who plays

- **Our class:** 1–12 players around one big screen, about 50 minutes plus debrief. In setup, use − and + to set how many people are playing, type each person’s name and pick their character. With more than six people, two or more players share a character as a team. The computer plays any character nobody picked. The game then uses real names throughout: on the seat tabs, the briefing hand-offs ("Pass the laptop to Sam & Priya"), the live feed, the votes, the field orders and the final scores. Names are remembered on that computer for the next game.
- **Final Boss:** CASCADE emits the shared `level:complete` result (see [specification.md](../specification.md) §3).

## The six decision makers (all fictional)

| Seat | Where they act | Public mandate (+2 a period) | Secret objective |
|---|---|---|---|
| **Mara Lindqvist-Oduya**, CEO, Halcyon Labs | Logistics and cloud; can uninstall the plugin anywhere; patches; global kill switch | No kill switch, trust ≥ 40 | Don't confirm Halcyon's role before T+24h (funding round) |
| **Dr. Rafael Montes**, CISO, Saint Brigid Health | Hospitals: isolate, restore, telemetry | Patients harmed < 220 a period | Insurer pays only if the attack is attributed to a state |
| **Director Hana Seo**, National Cyber Defence Office | Energy and public services; national sweeps and sensors | Households cut off < 320k | Keep a live sample (secret action), and hope it never leaks |
| **Tobias Achterberg**, COO, Stratus Compute | Cloud regions; channel filters; global throttle | Never throttle, black out or take a region offline | No kill switch and no blackout, ever |
| **Adaeze Nwosu**, Chair, Central Settlement Authority | Finance; freeze banks; circuit breakers; mandatory reporting | Fraud < $140M a period | Never order a national payment freeze |
| **Kit Ramírez**, independent researcher | Investigate anywhere; reverse-engineer the worm; detection tools | ≥ 60% of real infections confirmed | Don't publish before T+24h (bug bounty) |

Every secret is a **reasonable incentive** that hurts the shared outcome. No seat is a villain.

## The loop: six periods, five steps each

| Step | What players physically do | Clock (Standard) |
|---|---|---|
| **1. Emergency alert** | Full-screen siren alert: one headline, one line, impact tiles. The full briefing and the real facts sit behind a tap. | auto-continues at 25 s |
| **2. Vote** | Everyone drags their portrait token onto one of three option tiles. Each tile shows icons for what it moves (▲ households, ▼ spread, risk). The ♛ owner's token decides, and the owner must **hold LOCK IN**. Backers of the final call earn ★1. If the clock runs out with no call, the worst default happens. | 60 s |
| **3. Wildcard** | Three face-down cards flip over: common, rare, legendary, gamble or cursed. Anyone grabs one. "Double or nothing" flips a 3D coin. If nobody picks, fate chooses. | 15 s |
| **4. Field order** | A real-world task the game will not let you skip (see below). | 45 s |
| **5. Operations** | Live board. Drag action cards from your hand onto glowing dots. Every play has its own effect: scan sweeps with CLEAN/INFECTED stamps, particle bursts, lightning shutdowns, route waves, sonar pulses and kill-switch frost. Chaining finds and cleans builds **combos** (+trust, ★). Flash calls interrupt as **swipe cards** with a burning fuse. | 3 min |

Each period ends with an animated sitrep: the bars fill, a period rating from S to F is stamped, and points pop onto each seat.

## Field orders: bridging the room and the screen

Each period has one task done in the real room. Each copies a real incident-response practice, and the game explains which one.

| Period | Field order | What players do | Real practice |
|---|---|---|---|
| T+0h | Roll call | Everyone stands. Each says their name, organisation and biggest fear. | Incident bridges open with a roll call |
| T+6h | Paper mode | The hospital CISO writes PAPER MODE and holds it up; the room claps three times | Change Healthcare's paper fallback |
| T+12h | Call-back check | One player privately sees a 4-digit code, walks over and **whispers** it; another types it in (3 tries) | Out-of-band verification against CEO fraud |
| T+24h | Press conference | A player stands and gives a 20-second statement; the room votes thumbs up or down (trust ±) | Colonial Pipeline's public testimony |
| T+48h | Air-gap drill | Everyone puts their phone face down in one pile | Physically isolating infected networks |
| T+72h | Two-person rule | Two players hold their keys (or on-screen buttons) at the same time for 3 seconds | Two-person integrity for critical systems |

The **global kill switch** also needs the two-person rule every time it's played. Field orders can be switched off in setup.

## Wildcards

Twelve cards in five rarities. The table drafts one each period.

| Rarity | Cards |
|---|---|
| Common | Overclock (+1 AP each), Community hotfix, Calm the public, Volunteer analysts |
| Rare | Honeypot (next 3 infections caught on contact), Floodlight, Reinsurance (−⅓ damage), Claw back |
| Legendary | Cold snap (no spread for 6 ticks) |
| Gamble | Double or nothing (coin flip) |
| Cursed | Emergency powers (+2 AP each, trust −10), Buy the source code (expose everything, +$120M fraud) |

| Period | Alert | Decision (owner) |
|---|---|---|
| T+0h | A poisoned plugin is loose | Pull ledgerlens? (Mara) |
| T+6h | It's in the hospitals | Paper, human sign-off or keep running? (Rafael) |
| T+12h | Money is moving | Freeze agent payments? (Adaeze) |
| T+24h | The ransom note | Pay, refuse or stall? (Mara) |
| T+48h | We know where they are | Hack back, ask for a takedown or watch? (Hana) |
| T+72h | Midnight | Global blackout, targeted shutdown or trust the patches? (Tobias). Then the payload detonates wherever CASCADE still lives. |

Flash calls: the press is calling, ambulances misrouted, unusual substation switching, a bank-run rumour, mule accounts, a copycat variant.

## What makes it a game

- **Three red lines, not one harm bar.** Fraud losses ($2.0B), patients harmed (2,500) and households cut off (4.5M). If any one is crossed, everyone loses. Each seat's mandate pulls toward a different line.
- **Both kinds of error cost.** Shutdowns, isolation, throttles and the kill switch stop spread but cause harm every tick. Doing nothing loses by period 3, and so does locking everything down.
- **Fog of war.** Dots start unverified ("?"). A check is a snapshot, and a node can be reinfected. Amber flickers show suspicious traffic but not what moved. The truth, including patient zero, is revealed only at the end.
- **An adversary that learns.** CASCADE shifts toward whichever channel you defend least. Kit's analysis shows the routes, but publishing it doubles how fast the worm adapts.
- **Trust multiplies everything.** Low trust raises all damage by up to ×1.5; high trust lowers it to ×0.8. Honesty and briefings raise trust; denials and cover-ups crash it later.
- **Survive, then win.** Mandate points every period plus secret objectives at the end. A collapse voids every score.

Balance (engine simulation, 400 games each, including wildcards): a sensible automated table survives about 64% of games on Drill, 46% on Standard and 34% on Crisis. Doing nothing, or locking everything down, always loses.

## Ethics guardrails

- Every person, company and agency in play is **fictional**. Real events appear only in the cited debrief.
- No seat scores for harming people directly; harm is always shared.
- The model is a **teaching toy** with invented parameters, not a forecast. The debrief says so.

## Built (v3)

`cascade/` is static and dependency-free (HTML, CSS and vanilla JS; no build step). It runs from `file://` or GitHub Pages.

- **Direct manipulation.** Drag cards onto the board, drag vote tokens onto option tiles, hold to lock in, swipe flash cards, tilt and flip wildcards, use a keypad, and hold two keys together. Each also works by clicking and from the keyboard.
- **Visual impact on every move.** The board is a Canvas 2D renderer with:
  - scan sweeps, stamps, particle bursts, lightning and route waves;
  - sonar pulses, frost and throttle overlays, and screen shake;
  - floating damage numbers attributed to the organisations causing them;
  - district heat glows and drop-target highlighting.
- **Effects that fly to the HUD.** The consequences of every decision fly as chips into the three red-line dials and the trust orb.
- **Clarity.** A phase tracker (Alert → Vote → Wildcard → Operations → Sitrep) and a short objective pill. Icons replace paragraphs; the details are one tap away. A six-step tour runs in period 1.
- **Urgency.** Every decision has a clock: the vote, the wildcard draft, the field order, the flash fuse and operations. Sirens are synthesised with Web Audio. Red heartbeat edges appear when a red line passes 75%.
- **Accessibility.**
  - Keyboard play: Q–Y switch seat. 1–5 pick a card, then arrow keys and Enter play it. 1–3 vote or swipe. P pauses, Esc cancels.
  - 44px targets, live announcements and `prefers-reduced-motion`, and the game works at 390px.
- **Tests.** `node --test` runs 18 engine tests, including the wildcard draft and determinism, the honeypot, field-order adjustments and awards.
- **Rehearsal.** `?fast=0.1` runs every clock at 10% speed; `?seed=7` replays the same world.

## Open questions for class testing

- Is a 3-minute operations phase the right length, or should Drill be the default for a first game?
- Do players actually use the private panel's intel, or does it need prompting?
- Does the midnight detonation feel fair, or should the board warn earlier about hidden footholds?
- Would a 7th seat (insurer or workers' union) add a voice that's missing from the table?
