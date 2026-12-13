# 02 · Clean-Slate Concept Ideation, Selection & Red-Team Audit

---

## 1. Ideation Mandate

Generate five completely distinct, original, high-ceiling web-first concepts from first principles, then score them mercilessly against the **6 CrazyGames Hit Gates**:
1. **CTR & Silent Video Spectacle** (0.4s scroll-stopper)
2. **Instant Onboarding (<3s Conversion)**
3. **25-Minute Session Legs** (Micro + Meso + Macro loops)
4. **D1/D7 Retention & Virality**
5. **Natural, High-Yield Ad Monetization** (Midgame + Rewarded + Banner fit)
6. **60fps Web Technical Feasibility** (Chromebook + Mobile, <2 MB, solo/small-team scope)

---

## 2. Five Candidate Concepts Evaluated

| # | Concept | Core Hook | Why Considered | Fatal Weakness / Risk | Score (/60) |
|---|---|---|---|---|---|
| **C1** | **Wrecking Magnet** *(Pendulum Demolition Katamari)* | Swing a magnetized wrecking ball from a crane; debris sticks to grow the ball and topple towers into a shredder. | High physical destruction fantasy; fun thumbnail. | Rigid-body multi-story stacking jitters at 60fps on Chromebooks; narrow roguelite synergy depth after 15 mins. | **41/60** |
| **C2** | **Abyssal Drill-Rig** *(Subterranean Rocket-Drill Roguelite)* | Pilot a steerable rocket drill deep into an alien crust, chaining magma pockets & bosses before fuel runs out. | Strong depth curiosity ("what's at 5,000m?") and clear upgrade loop. | Crowded digging category on web; subterranean brown/rock palettes suffer lower CTR at 160px thumbnail scale. | **45/60** |
| **C3** | **Orbital Slingshot: Planet Cracker** *(Gravity Physics Chain-Smasher)* | Slingshot probes around gravity wells to slice fleets and shatter crystal moons. | Elegant physics; striking neon-cosmos art. | Curved gravity aiming causes high early bounce rate on casual mouse/mobile users (fails Gate 2 instant mastery). | **39/60** |
| **C4** | **Turret Train** *(Armored Modular Express)* | Drive an endlessly lengthening armored battle-train across a desert loop; add synergistic weapon wagons. | Great visual progression ("10-wagon monster train!") and strong meta-loop. | Plays mostly like a passive auto-battler; lacks active tactile mouse/touch input juice during waves. | **46/60** |
| **C5** | **PINBALL HEIST** *(Live Contraption-Building Pinball Roguelite Vault-Smasher)* | Aim & fire customizable physics orbs into an advancing clockwork vault—**place `×2 Prisms`, `⚡ Tesla Bumpers`, `🧲 Grav-Turbines`, and `🌀 Portals` directly inside the arena**—then slam returning balls back up with **Crit Flippers** to chain-detonate multi-part Boss Safes, and gamble **Cash Out vs Double Down**! | Unites proven 2024–2026 hit DNA (*Balatro* multiplicative juice + *Ball x Pit* volley action + *Ballionaire* board-building + true pinball flipper tactility) into an **unoccupied niche** with explosive silent-video CTR and surgical 3-minute ad pacing. | Must solve 4 engineering/UX challenges: (a) Wave-1 zero-friction onboarding, (b) 60fps under 80+ ball chaos, (c) 16:9 desktop vs 9:16 mobile framing, (d) preventing infinite stall loops. All 4 have clean architectural solutions (see Section 4). | **57/60** |

---

## 3. Why *Pinball Heist* Has Genuine Breakout Potential

### The Blue-Ocean Mechanics Fusion

Existing web & indie games split three beloved mechanics into separate silos:
- **Brick-Breaker Roguelites** (*Ballz*, *PunBall*, *Ball x Pit*): Great aiming & advancing waves, **but** the board is passive (you don't build physical pinball machines inside it) and once you fire, you passively wait.
- **Pachinko Roguelites** (*Peglin*, *Ballionaire*): Great peg synergies, **but** enemies sit detached in a static UI box above the physics board—no spatial urgency or advancing threat.
- **Classic Pinball**: Incredible tactile flipper rush, **but** punishing drain-deaths kill casual sessions in 90 seconds and lack roguelite build-crafting.

***Pinball Heist* fuses all three into one unified arena:**
1. **Enemies & Contraptions Share One Physics Space** — A `🧲 Grav-Turbine` traps sawblades right on top of a Boss Padlock; a `⚙️ Grinder Wheel` deflects balls *and* shreds advancing Vault-Crabs pushed into it.
2. **Zero-Punishment Active Flippers** — Missing a falling orb NEVER costs a life (it simply reloads cleanly for your next turn). Clicking/tapping when a glowing orb hits the bottom Flipper Zone triggers a **CRIT FLIPPER SLAM**—launching it straight back into your contraption engine with `+50% speed` and `×1.5–×3.0` damage without ending your turn!
3. **16 Discoverable Orb Fusions** — Pairing specific Orbs + Contraptions (or dual Orbs) mid-run forges dramatic evolved projectiles (`Buzzsaw + Furnace = Inferno Saw`, `Tesla + Frost = Cryo-Storm`, `Black Hole + Cannonball = Singularity`). Players stay glued chasing their next discovery.
4. **The Heist Dilemma** — Beating Wave 5's Boss Vault doesn't silently boot you to a menu. Gold piles up in front of you with a flashing getaway lever: **BANK SAFELY** or **DOUBLE DOWN (×2 / ×3 / ×5 Overdrive)**!

---

## 4. Ruthless Red-Team Audit (Attacking Our Own Design)

Before finalizing the GDD, we attacked *Pinball Heist* from 7 publisher/player skepticism angles and engineered structural fixes directly into the design:

| # | Red-Team Attack | Concrete Engineering / Design Fix |
|---|---|---|
| **1** | *"Placing contraptions on Wave 1 will confuse casual players and tank 1-minute conversion!"* | **Zero placement before first dopamine hit.** Frame 1 loads live into Wave 1 with a glowing `×2 Prism` and 2 TNT crates *already placed* and a gently pulsing aim guide. First shot explodes the wave in 6 seconds. Only *after* Wave 1 clears does a 3-card draft appear—and tapping a Contraption highlights **2–3 glowing green Sweet-Spot sockets** for instant 1-tap placement (with free drag-drop supported too). |
| **2** | *"80+ duplicated balls will choke school Chromebooks and budget phones!"* | **Overcharge Fusion Cap (64 Desktop / 48 Mobile).** When a `×2 Prism` would exceed the entity cap, it does NOT spawn ball #65—it **OVERCHARGES** the passing ball (`DMG ×2`, blazing white-gold halo, `⚡ OVERCHARGE ×4!` pop-up, bigger shockwave). Turns a hardware safety ceiling into the game's ultimate visual climax! |
| **3** | *"A portal/turbine infinite loop will trap balls forever and bore the player!"* | **3-Layer Anti-Stall System:** (1) Every orb has a hard **Max Flight Time (12s)** and **Per-Contraption Gate Cooldown (0.25s)**; (2) After 5 seconds of flight, automatic **Turbo Speed-Up (`1.5× → 2.5× → 4×`)** kicks in smoothly; (3) An instant **MAGNET RECALL** button (always clickable after 2s) vacuums all orbs back and converts remaining bounces into bonus gold! |
| **4** | *"Pinball arenas are vertical—won't CrazyGames 16:9 desktop iframes look empty with ugly sidebars?"* | **Dual-Native Diegetic Workshop Framing.** On `16:9` desktop, the `4:5` steel vault sits centered between two live animated brass panels: **Left Wing** (Live Ammo Conveyor Belt, Fusion Tracker, Pressure/Combo Gauge) and **Right Wing** (Wave/Boss Map, Contraption Inspector, Turbo/Recall Lever, Hub-only `300×250` Banner frame). On `9:16` mobile, the vault expands edge-to-edge with compact top/bottom thumb bars. |
| **5** | *"What if players feel forced to watch ads or rage-quit over interstitials?"* | **Zero mid-shot ads, ever.** Midgame ads fire *only* at the post-Heist Cashout/Breach screen (every ~3 min). Every Rewarded Ad is an exciting superpower (`Take All 3 Cards`, `2× Haul`, `Emergency Vault Shield`), never a paywall—the entire 5-World campaign is 100% beatable with zero ads watched. |
| **6** | *"Will players run out of content after 15 minutes?"* | **5 Distinct Worlds × 5 Multi-Part Bosses + 12 Orbs + 16 Secret Fusions + 12 Contraptions + Overdrive Endless + 14 Daily Mutators + 12 Unlockable Pip/Cannon Skins.** Reaches 4–8+ hours of natural mastery and 20–30 min average sessions. |
| **7** | *"Could 'Heist' trigger PEGI-12 or school-filter issues?"* | **Whimsical Clockwork Cartoon Tone.** Zero realistic banks, zero real weapons, zero crime glorification. You are **Pip the Brass-Goggles Raccoon** cracking cartoonish automated tax-vaults guarded by goofy piggy-bank bots and wind-up safes. Clean PEGI-7/PEGI-12 aesthetic. |

---

## 5. Built-In Virality & Organic Growth Hooks

1. **Clip-Ready "Overcharge Cascade" Moments:** Every 10 minutes, players accidentally build an absurd synergy (e.g., `Portal + ×2 Prism + Inferno Saw + Golden Bell`) that turns the vault into a golden firework storm with `OVERCHARGE ×32` and a massive Boss shatter—tailor-made for TikTok / YouTube Shorts / Discord screen-captures.
2. **Visual "Heist Receipt" Share Card (Zero-URL Compliant):** At the end of any winning or Overdrive run, a crisp one-click **Copy Heist Receipt** copies a plain-text badge summary (Vault Tier, Peak Overcharge, Biggest Single Shot DMG, Active Fusions, Daily Seed Score — **strictly zero external URLs or social links**, with graceful copy-box fallback if iframe clipboard permissions are restricted) for friend-to-friend score bragging.
3. **Daily Seeded Heist (`DAILY BLUEPRINT`):** Every UTC day generates one shared deterministic vault seed + wild mutator (e.g., *"PRISM MADNESS: Start with 3 ×2 Prisms, Enemies have 2× HP"*), fueling natural D1/D7 return rituals and "beat my score on today's blueprint" social pull.
