# Final Boss — Concept

*A class-built game where every level teaches one course idea, and the boss has learned from how we all played.*

---

## One-line pitch

Each student builds one level. Each level is a defend-or-investigate challenge drawn from course content: shell companies, bridge hacks, trafficking red flags, supply-chain tracing. In every level an **Adversary** watches which rules you enforce and routes around them. The **Final Boss** combines a trick from every level, and its choices are weighted by how the class actually played.

## The problem it dramatises

This course keeps returning to one point: **systems on the open internet must assume bad actors, and bad actors adapt.**

- **Ronin bridge (2022):** $568M drained after attackers obtained 5 of 9 validator keys, and one of those keys came from a permission nobody had revoked. The cryptography never broke. The *trusted credentials* did.
- **Ethereum:** survives on the same open internet by putting stake at risk (slashing) and having every node verify every block. There is no perimeter.
- **Nvidia chip saga (2025–26):** front companies with plausible names, renamed subsidiaries and Southeast Asian hops obtained "trusted partner" or "legitimate customer" status. One example: Megaspeed, a 2015 games company renamed in 2023. Reputation was the attack surface.
- **Human trafficking proxies:** a single red flag is ambiguous, and clusters of weak signals are evidence. Over-flagging harms real people.

Most compliance training teaches a checklist. This game makes **the checklist the weakness**. Every rule you enforce becomes a rule the Adversary learns to dodge.

## Who plays

- **Our class:** a 10–15 minute run in a session, then a debrief.
- **Future CoLab cohorts and visitors:** a hands-on way into the course themes.
- **Policy and compliance audiences:** a feel for why static red-flag lists fail at scale.

## Core loop (every level)

1. **Observe.** Signals arrive: applications, transactions, shipments, ads.
2. **Decide.** Act (approve, block, tag) or spend limited budget to **investigate**.
3. **Consequence.** Value is kept or lost. False positives cost too, in lost customers and harm to legitimate actors.
4. **Adapt.** The Adversary updates which signals it hides, based on what you acted on.

## Shared systems

| System | What it does | Course idea |
|---|---|---|
| **Reputation** | Earned for good calls, slashed for harmful ones, staked to unlock tools | PoS staking and slashing |
| **Investigation budget** | Limited, so you must triage | Finite compliance resources |
| **Adversary memory** | Counts which signals you punish and stops showing them | Goodhart's law / adversarial adaptation |
| **Evidence types** | Registry, trade and reported claims carry different confidence | Due-diligence evidence standards |
| **Debrief** | Shows the real case behind each mechanic, with sources | Teaching moment |

## Levels (proposed)

| Level | Course hook | Player does | Lesson |
|---|---|---|---|
| **1. Gatekeeper** *(prototype built)* | Reputation systems; Nvidia saga | Approve, deny or investigate chip-partner applicants | Static rules get gamed; false positives have costs |
| **2. Bridge Keeper** | Ronin exploit | Design a validator set, threshold, key rotation and monitoring | Concentration and stale permissions break thresholds |
| **3. Fifty-One Percent** | Ethereum PoS | Defend stake distribution against a buy-up and censorship | Security = economic cost + decentralization |
| **4. Red Flags** | Trafficking/fraud proxies | Tag clusters of weak signals in a feed | One proxy is ambiguous; clusters are evidence |
| **5. Paper Trail** | Sayari, beneficial ownership | Trace goods through an ownership graph; each query costs a turn | Evidence types matter |
| **6. Stockpile** | Critical minerals | Hold a reserve through shocks | Correlated supplier failure |

Full detail is in [`IDEAS.md`](IDEAS.md).

## The Final Boss: "The Composite"

The boss uses one trick from each level, in sequence:

1. Applies as a partner with a clean-looking shell (Gatekeeper).
2. Phishes a validator key (Bridge Keeper).
3. Buys stake to delay your transactions (Fifty-One Percent).
4. Recruits through fake job ads (Red Flags).
5. Reroutes goods through a third country (Paper Trail).
6. Times an export ban against your reserve (Stockpile).

Players form a team (one per level) with a shared Reputation pool. The boss is seeded from the class's exported play logs, so the class's own habits are what it attacks.

## What makes it different

- **The opponent learns.** It isn't a quiz with fixed answers.
- **Both kinds of error cost.** Missing a front loses value; blocking a real customer loses revenue and harms people.
- **Every mechanic is a real case.** The debrief cites it.
- **Modular.** Each student's level is self-contained, and the boss ties them together.

## Ethics guardrails

- Gameplay uses **fictional entities only**. Real cases appear only in the cited debrief.
- Red Flags shows **signals, never victims**.
- Scoring penalizes over-flagging as well as under-flagging.
