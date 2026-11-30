# Final Boss — Specification

Companion to `concept.md`. It covers (1) how levels plug into the shared lab repo and (2) the Gatekeeper prototype as built.

---

## 1. Design principles

1. **Static and dependency-free.** Every level is plain HTML/CSS/JS that runs from `file://` and GitHub Pages. There is no build step and there are no API keys in the browser.
2. **Self-contained levels.** Each level lives in its own folder and exposes one small interface (§3), so students can build in parallel.
3. **Fictional gameplay, real debrief.** Entities in play are invented. Real cases appear only on the debrief screen, with sources.
4. **Both errors count.** Every score includes a cost for false positives as well as misses.
5. **Accessible.** Controls are keyboard-operable with 44px targets and visible focus. Layouts work at 360px. Motion respects `prefers-reduced-motion`.

---

## 2. Proposed lab repo structure

```
/README.md            overview, how to play, credits
/index.html           hub: level select + Final Boss
/ideas/<student>.md   one ideas file per student
/levels/<level-id>/   index.html, level.js, assets/
/boss/                Final Boss level
/shared/
  score.js            Reputation pool, budget, scoring helpers
  adversary.js        shared adaptation model
  debrief.js          debrief panel component (case + sources)
  style.css           common look
/data/
  playlogs/           exported class play logs (JSON)
  cases.json          real-world cases used in debriefs, with sources
/docs/                design doc, ethics guardrails, contribution guide
```

---

## 3. Level interface (contract)

Each level calls the shared modules and emits one result object when finished:

```js
// levels/<id>/level.js
export const meta = {
  id: "gatekeeper",
  title: "Gatekeeper",
  courseHook: "Reputation systems; Nvidia chip saga",
  minutes: 3
};

// on finish:
window.dispatchEvent(new CustomEvent("level:complete", { detail: {
  level: "gatekeeper",
  outcome: { valueKept: 120, valueLost: 40, falsePositives: 2, reputation: 88 },
  adversaryMemory: { young: 3, rename: 1, route: 2 },   // what the player punished
  decisions: [ { round: 1, action: "deny", visibleSignals: ["young","route"], truth: "front" } ]
}}));
```

- **The hub** listens for `level:complete`, adds the outcome to the shared Reputation pool and stores the log.
- **The boss** reads all `adversaryMemory` objects, then weights its tactics toward the signals the class punished *least*.

---

## 4. Gatekeeper prototype (built: `prototype/index.html`)

### Setup
- 12 applicants per game; each is a front with probability 0.5.
- 6 investigations per game; investigating reveals hidden signals for that applicant.
- Seven signal types:

| Key | Signal | Real-world basis |
|---|---|---|
| `young` | Incorporated < 1 year ago | Young shells in DOJ cases (e.g. Janford Realtor, Earthmade) |
| `rename` | Recent name change | Inspur → Aivres; 7Road → Megaspeed |
| `massaddr` | Mass-registration address | BIS address listings (Hong Kong, 2024) |
| `route` | Ships via a transit hub | Malaysia/Thailand/Singapore routing |
| `mislabel` | Goods described vaguely | GPUs labelled "adapter modules" (Houston case) |
| `opaque` | Owners not disclosed | Missing parent links in registries |
| `volume` | Order far above stated size | Orders exceeding plausible demand |

### Generation
- **Fronts** carry 3–4 signals, chosen from those with the *lowest* `learned[]` count. That is the adaptation.
- **Legitimate applicants** carry 0–2 signals at random, as false-positive bait.
- 1–2 signals per applicant are hidden until investigated.
- Order sizes overlap for fronts and legitimate firms, so size alone gives nothing away.

### Adaptation
```
on Deny:  for each visible signal s:  learned[s] += 1
front generation prefers signals with the lowest learned[s]
```

### Scoring
| Decision | Truth | Effect |
|---|---|---|
| Approve | Legit | +order value (revenue) |
| Approve | Front | +racks diverted; reputation −15 |
| Deny | Front | reputation +3 |
| Deny | Legit | lost sale; reputation −5 |

End grade: **Resilient** (0 diverted and > $100M revenue), **Leaky** (< 100 diverted), **Captured** (otherwise).

### Tested
- Automated headless play of 12 rounds: adaptation meter and end screen work, with no console errors.

---

## 5. Backlog

- [ ] Debrief screen with real cases and sources (`data/cases.json`)
- [ ] Play-log export (Copy JSON button) matching §3
- [ ] Move shared logic into `shared/score.js` and `shared/adversary.js`
- [ ] Level 2, Bridge Keeper (Ronin), as the next build
- [ ] Red-team mode: a second player hides signals as the Adversary
- [ ] Hub page and Final Boss once 3+ levels exist
