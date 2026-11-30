# Game design notes

## Core loop (every level)
1. **Observe**: signals appear (applications, transactions, shipments, ads)
2. **Decide**: act (approve / block / tag) or spend budget to **investigate**
3. **Consequence**: value kept or lost; false positives cost too
4. **Adapt**: the Adversary updates which signals it hides, based on what you acted on

## Shared systems
| System | Behaviour | Real-world analogue |
|---|---|---|
| Reputation | Earned for correct calls, slashed for harmful ones, staked to unlock tools | PoS staking & slashing |
| Investigation budget | Limited, so you must triage | Compliance teams' finite resources |
| Adversary memory | Counts which signals you punish; deprioritizes them | Attackers routing around controls |
| Evidence types | Registry / trade / reported, with different confidence | Due-diligence evidence standards |
| Debrief | Shows the real case behind each mechanic, with sources | Teaching moment |

## Adversary model (prototype)
```
learned[flag] += 1   // each time the player denies an applicant showing that flag
front.flags = pick 3–4 flags, preferring those with the lowest learned[] count
```
Planned for the full game: weight by recency, add "decoy" flags, and seed the Final Boss from aggregated class play.

## Data model (proposed for the lab repo)
```json
{
  "level": "gatekeeper",
  "session": "uuid",
  "decisions": [{ "round": 1, "action": "deny", "visibleFlags": ["young","route"], "truth": "front" }],
  "outcome": { "revenue": 120, "diverted": 40, "reputation": 88 }
}
```
Players export a JSON play log with a Copy button; the boss level imports the class's logs.

## Ethics guardrails
- Fictional entities only in gameplay; real cases appear only in the cited debrief
- Red Flags level: signals only, never depictions of victims
- Scoring penalizes over-flagging as well as under-flagging
