# Final Boss: ideas & prototype

My contribution to the Ethical Tech CoLab's joint gamified experience (Fall 2026).
Lab repo: https://github.com/Ethical-Tech-CoLab/final-boss-fall-2026

**Concept:** *The Adversary learns.* Each level turns one piece of course content into a defend-or-investigate challenge, with an opponent that adapts to whatever rules you enforce. The Final Boss combines every level's tactics.

- 💡 [concept.md](concept.md): pitch, core loop, shared systems, levels, Final Boss
- 🛠️ [specification.md](specification.md): lab repo structure, level interface, Gatekeeper spec
- 📄 [IDEAS.md](IDEAS.md): six level concepts and the Final Boss design in detail
- 🎮 [prototype/](prototype/index.html): **Gatekeeper**, a playable level (vanilla HTML/JS, no build step)
- 🧭 [docs/game-design.md](docs/game-design.md): core loop, shared systems, data model
- ✅ [docs/project-startup.md](docs/project-startup.md): startup checklist and how this moves into the lab repo

## Play the prototype
Open `index.html` (landing page) or `prototype/index.html` in a browser. There's no build step.
Live, once GitHub Pages is enabled: `https://indiaclarke03-ops.github.io/FinalClassIdeas/`

## Course content mapped to mechanics
| Course topic | Mechanic |
|---|---|
| Adversarial environments / open internet | Adversary that adapts to your enforcement |
| Reputation systems | Shared Reputation pool that can be staked and slashed |
| Ronin bridge exploit | Validator-threshold design and stale permissions (Bridge Keeper) |
| Ethereum resilience | Stake distribution and censorship attacks (Fifty-One Percent) |
| Digital proxies (trafficking, fraud) | Clustered weak-signal detection (Red Flags) |
| Sayari / beneficial ownership | Graph tracing with costed queries (Paper Trail) |
| Critical minerals | Reserve management under shocks (Stockpile) |

## Status
- [x] Ideas drafted
- [x] Gatekeeper prototype playable
- [ ] Feedback from class
- [ ] Move ideas into the lab repo (see docs/project-startup.md)

## License
MIT
