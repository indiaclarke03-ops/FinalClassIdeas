# Project startup checklist

## In my personal repo (this one)
- [x] README with concept, links, status
- [x] concept.md and specification.md
- [x] IDEAS.md with level concepts
- [x] Prototype that runs with no build step
- [x] LICENSE (MIT) and .gitignore
- [ ] Enable GitHub Pages (Settings → Pages → Deploy from branch → `main` / root)
- [ ] Add the repo URL to the assignment submission

## Moving into the lab repo (`Ethical-Tech-CoLab/final-boss-fall-2026`)
1. Fork or clone the lab repo once it's shared in class
2. Create a branch: `git checkout -b india/gatekeeper-and-ideas`
3. Copy in:
   - `IDEAS.md` → `ideas/india-clarke.md`
   - `prototype/` → `levels/gatekeeper/`
   - `docs/game-design.md` → merge into the shared design doc, if there is one
4. Open a pull request describing which levels and mechanics I'm proposing
5. Use issues for open questions (art direction, play-data storage, real vs. fictional data)

## Suggested lab repo structure
```
/README.md          overview, how to play, credits
/ideas/             one file per student
/levels/<name>/     each level self-contained (index.html + assets)
/boss/              the Final Boss level
/shared/            common CSS, reputation/score module, debrief component
/docs/              design doc, sources, ethics guardrails
```
