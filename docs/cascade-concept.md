# CASCADE: concept

*Six people. One AI-agent worm. Seventy-two hours.*

## One-line pitch

An instruction hidden in a supplier's invoice is copying itself from one company's AI agents to the next. Six decision makers can stop it. Each has a public mandate, a secret objective and one move per round. Every defence they build teaches the worm where not to go.

## Why this risk

Companies are handing AI agents real authority: buying, paying, scheduling, writing code. Those agents read each other's output. That makes a new kind of risk: a worm that spreads not through a software bug but through **instructions inside ordinary content**. Researchers have already demonstrated this ([Morris II, 2024](https://arxiv.org/abs/2403.02817); [indirect prompt injection, 2023](https://arxiv.org/abs/2302.12173)). The game asks what happens to the people who have to respond.

It carries forward this repo's core idea, **the Adversary learns** (see [concept.md](../concept.md)). The adversary is no longer one level's mechanic. It is the whole game.

## Who plays

- **Our class:** 6 players around one laptop or projector, about 45 minutes plus debrief.
- **Future CoLab cohorts:** a hands-on way into adversarial systems, disclosure ethics and systemic risk.
- **Final Boss:** CASCADE emits the shared `level:complete` result (see [specification.md](../specification.md) §3), so it can plug into the class hub.

## The six decision makers (all fictional)

| Seat | Leverage | Public mandate | Secret objective (the tension) |
|---|---|---|---|
| **Mara Lindqvist-Oduya**, CEO, Halcyon Labs | Patches every Relay agent; owns the kill switch | Keep Relay running and trusted | Don't disclose before T+24h, when her funding round closes |
| **Dr. Rafael Montes**, CISO, Saint Brigid Health | Can take hospitals offline; best early-warning telemetry | Keep care running | Insurer only pays if the attack is attributed to a state |
| **Director Hana Seo**, National Cyber Defence Office | Sector shutdowns, national sensors | Protect energy and public services | Keep a live sample for offensive use, and hope it never leaks |
| **Tobias Achterberg**, COO, Stratus Compute | Can throttle everyone's compute | Keep the cloud up | Halcyon is his biggest customer: no kill switch |
| **Adaeze Nwosu**, Chair, Central Settlement Authority | Can halt payments and force disclosure | Hold public confidence | Reappointment depends on never halting payments |
| **Kit Ramírez**, independent researcher | The only one who sees the worm's route | Make the public picture match reality | Bug bounty pays only if Kit stays quiet until T+24h |

Every secret objective is a **reasonable incentive** that hurts the shared outcome. No seat is a villain.

## Core loop (6 rounds: T+0h → T+72h)

1. **Wire:** a scripted development (hospital hit, mutation, copycats, a leaked sample or a Monday surge, the inquiry).
2. **Talk:** open negotiation, nothing binding.
3. **Private orders:** pass the laptop. Each seat sees its secret, **private intel** (the true state of its own sector) and four actions.
4. **Reveal and resolve:** orders flip together, then CASCADE spreads for three ticks along agent-to-agent links.
5. **Adapt:** CASCADE shifts weight toward the channels defended least.

## Shared systems

| System | Behaviour | Course idea |
|---|---|---|
| **Systemic harm** (collapse at 100) | Comes from infections **and** from shutdowns, throttling and kill switches | Both kinds of error cost |
| **Public trust** | Multiplies harm when low; disclosure raises it, cover-ups and false reassurance crash it | Reputation systems |
| **Fog of war** | The globe shows only *detected* infections; the truth is revealed at the end | Evidence vs. assumption |
| **Adversary memory** | Channel weights move toward weak defences; publishing doubles the learning rate | Goodhart's law / adaptive attackers |
| **Mandate + secret scoring** | Survive *and* win are different things; collapse voids all scores | Collective action |

## Ethics guardrails

- Every person, company and agency in play is **fictional**. Real events appear only in the cited debrief.
- No seat scores for harming people directly; harm is always shared.
- The model is a **teaching toy** with invented parameters, not a forecast. The debrief says so.

## Built (v1)

`cascade/` is a static, dependency-free build (HTML, CSS and vanilla JS; runs from `file://` or GitHub Pages):

- Canvas globe with a hand-rolled 3D projection, glow, animated transmission packets, drag to rotate
- Procedural SVG portraits for all six seats
- Hand-off curtains, private briefings, simultaneous reveal, situation reports, truth reveal, debrief with 9 sourced real cases and play-log JSON export
- Keyboard play (1–5 to choose, Enter to lock in), 44px targets, visible focus, `prefers-reduced-motion`, works at 390px
- `node --test`: 10 engine tests (determinism, both-errors-cost balance, adaptation, once-only actions, Final Boss interface)

## Open questions for class testing

- Is 45 minutes right, or do six rounds of six hand-offs drag? (Option: untimed talk, 60-second private turns.)
- Do secret objectives produce real temptation, or does everyone just cooperate?
- Should Kit's view of the worm's route be the only one, or should the lab also see a version of it?
- Would a 7th seat (insurer or workers' union) add a voice that's missing from the table?
