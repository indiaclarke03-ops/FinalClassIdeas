# Final Boss: game ideas

These are ideas for the joint gamified experience built from course content. Each idea can stand alone as a **level**, and the Final Boss combines tactics from all of them.

## The core idea: "The Adversary learns"

Across the semester the course kept returning to one point: **systems on the open internet must assume bad actors, and bad actors adapt.** Most compliance games teach a checklist. This one makes the checklist the weakness.

- Every level has a **Defender** goal (keep value, trace goods, protect people) and an **Adversary** that watches what you enforce and routes around it.
- Players earn **Reputation**, which works like Ethereum stake: they can lose it for bad calls (slashing) and spend it to unlock investigations.
- The **Final Boss** is one adversary that has "learned" from the whole class's play across every level, using the aggregate decision data in the shared lab repo.

---

## Level ideas

### 1. Gatekeeper: reputation under attack *(prototype included)*
**Course hooks:** reputation systems, the Nvidia chip saga, shell-company red flags
You run a chipmaker's partner program. Applicants show signals (young entity, rename, mass address, transit hub, vague goods). You can approve, deny, or spend budget to investigate. The Adversary drops whichever flags you punish most.
**Lesson:** a static rulebook is a closed reputation system, and attackers optimize against it. False positives have real costs.
→ `prototype/index.html`

### 2. Bridge Keeper: the Ronin problem
**Course hooks:** Ronin exploit, validator thresholds, stale permissions
Design a validator set for a cross-chain bridge under a budget: number of validators, threshold, independence of operators, key rotation, monitoring. Then run attack waves: phishing (Lazarus-style fake job offers), a forgotten allowlist, and an RPC backdoor.
**Lesson:** concentration (4 of 9 keys with one operator) and unrevoked permissions break the threshold model. Detection lag multiplies losses.

### 3. Fifty-One Percent: securing an open network
**Course hooks:** Ethereum PoS, slashing, censorship resistance, open source vs. closed source
Players are validators. An attacker tries to buy a third, then half, of the stake, while a "nation-state" tries to censor transactions. Players pick client diversity, geography and stake distribution.
**Lesson:** security comes from economic cost plus decentralization, not from a perimeter.

### 4. Red Flags: proxy hunting
**Course hooks:** digital proxies in human trafficking, fraud and drug trade
A feed of job ads, social posts, shipments and payments, mostly innocent. Players tag clusters of weak signals (the same phone number in 30 ads, upfront fees, passport requests) before a deadline.
**Lesson:** a single proxy is ambiguous; clustered proxies are evidence. Includes an ethics meter, because over-flagging harms real people.
**Care:** no graphic content; victims are never shown, only the signals.

### 5. Paper Trail: follow the goods
**Course hooks:** Sayari relationships, transshipment, beneficial ownership
Trace a shipment of graphite or GPUs through a graph of real-looking (fictional) entities. Each Sayari-style query costs a turn. Find the hidden UBO before the goods clear customs.
**Lesson:** where ownership and trade records conflict, and why evidence types matter.

### 6. Stockpile: hold the reserve *(links to my Stockpile Strategist build)*
**Course hooks:** critical minerals, supply shocks, policy trade-offs
Manage a national reserve through real events. The Adversary here is the market plus an export-ban shock.

---

## Final Boss: "The Composite"

The boss combines one trick from each level:
1. It applies for partnership with a **clean-looking shell** (Gatekeeper)
2. It **phishes a validator** on your bridge (Bridge Keeper)
3. It **buys stake** to delay your transactions (Fifty-One Percent)
4. It **recruits through fake job ads** (Red Flags)
5. It **reroutes goods** through a third country (Paper Trail)
6. It **times an export ban** against your reserve (Stockpile)

Players work as a **team**, one per level, and share a Reputation pool. The boss's choices are weighted by how the class actually played each level, so the class's own habits are what it attacks.

## Multiplayer modes for class
- **Red team / Blue team:** half the class plays the Adversary, choosing which signals to hide
- **Relay:** each student's level hands its outcome (stolen funds, diverted racks) to the next level as a handicap
- **Debrief screen:** shows the decisions and the real-world case each mechanic is based on, with sources

## Open questions for the group
- One shared visual style or a distinct art direction per level?
- Where do we store class play data? (GitHub Pages is static; options are a simple JSON export or a small backend)
- How much real-entity data do we use? Default: fictional entities, real *patterns*, cited cases in the debrief
