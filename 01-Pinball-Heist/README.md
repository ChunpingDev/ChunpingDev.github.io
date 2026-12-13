# PINBALL HEIST — Executive Design Blueprint

> **One-Sentence Pitch:** Crack absurdly armored clockwork bank vaults by firing customizable physics orbs through **live pinball contraptions you build right inside the battlefield**, slapping returning orbs back up with tactile **Crit Flippers** to trigger screen-melting chain reactions, then choosing whether to **Cash Out** to your Workshop or **Double Down** into Overdrive!

---

## 1. Why This Game Exists (Commercial Thesis)

**Pinball Heist** is purpose-built from first principles to pass **CrazyGames Basic Launch** (top-tier CTR, >85% conversion, 18–30 min average session, 18–24% D1 retention) and maximize **Full Launch ad revenue** without sacrificing player goodwill.

| Commercial Pillar | How *Pinball Heist* Wins |
|---|---|
| **CTR (Thumbnail & 15s Silent Hover Video)** | Iconic cartoon mascot (**Pip**, a brass-goggles raccoon inventor) + exploding clockwork bank vault + silent 15s hover loop showing `1 ball → ×2 Prism → 16 lightning/saw balls → Boss Safe shattering in a coin fountain`. Immediately legible at 160px wide. |
| **Play Conversion (<3s to Dopamine)** | Pure HTML5 Canvas 2D + procedural WebAudio (<1.5 MB initial bundle, <1.2s load on Chromebooks & mobile). Opens directly on a live, pre-primed Wave 1 vault with one glowing `×2 Prism` and two TNT crates—first click detonates a chain reaction within 3 seconds. |
| **Session Length (Target: 20–30+ min)** | Three stacked dopamine loops: **5s tactile bounces + Flipper Slams** → **3-min 5-wave Heist + Boss + Cash-Out/Double-Down gamble** → **Permanent Workshop Upgrades + 16 Secret Orb Fusions Codex + 5 Worlds**. |
| **D1 / D7 Retention (Target: 18–25% D1)** | Daily Mutated Heist (seeded chaos rules + score chasing), 7-Day Safe-Cracker key streak, unfinished 16-Fusion Codex silhouettes, multi-tier Vault unlocks, and seamless CrazyGames Cloud Save (`SDK.data`). |
| **Monetization (High ARPDAU, Ethical)** | Natural 2.5–3.5 min heist breaks match CrazyGames' 3-min Midgame cap with zero mid-shot interruption. Five high-desire opt-in Rewarded Ad hooks (led by **"Greedy Draft: Take All 3 Cards"** and **"2× Vault Haul"**), plus clean Hub-only Banners. |
| **Engineering Safety (60fps Everywhere)** | Zero third-party physics engine bloat. Fixed-timestep swept collision physics + **64-ball Overcharge Fusion Cap** (excess balls merge into `×2 / ×4 / ×16 OVERCHARGE` damage instead of lagging!). Dual-native 16:9 Desktop + 9:16 Mobile layout. |

---

## 2. Core Pillars

1. **Build the Machine Inside the Fight** — You don't just pick invisible `+10% DMG` buffs. You physically place `×2 Prisms`, `⚡ Tesla Bumpers`, `🧲 Grav-Turbines`, `🔥 Furnace Anvils`, and `🌀 Portals` directly onto the battlefield to engineer your own pinball blender.
2. **Active Pinball Juice, Zero Drain Punishment** — Missed balls reload safely into your cannon (advancing enemies 1 row like a turn-based tactics game), while timely taps/clicks fire your **Brass Crit Flippers** to slam returning balls straight back into the vault for `×1.5–×3` chain extensions.
3. **Visible Balatro-Grade Escalation** — Every bounce climbs a pentatonic musical scale, increments visible multipliers, triggers **16 discoverable Orb Fusions** (`Saw + Fire = Inferno Saw`), and culminates in golden **OVERCHARGE** spectacles.
4. **The Heist Dilemma** — Beating a Vault Boss triggers a signature gamble: **Bank & Upgrade safely**, or **Double Down** into Overdrive Depths where loot multiplies `×2 / ×3 / ×5`—creating organic heart-pounding tension and natural Emergency Revive demand.

---

## 3. Document Map

### Research (`research/`)
- [`01-crazygames-market-and-algorithm.md`](research/01-crazygames-market-and-algorithm.md) — Independent first-principles analysis of CrazyGames' Basic→Full Launch funnel, algorithm KPIs, session/temporal behavior, ad-yield economics, and platform technical/asset constraints.
- [`02-concept-ideation-and-stress-test.md`](research/02-concept-ideation-and-stress-test.md) — Clean-slate ideation across 5 high-ceiling concepts, structured scoring, why *Pinball Heist* won, red-team failure-mode audit, and organic virality design.

### Complete Game Design (`docs/`)
- [`01-game-design-document.md`](docs/01-game-design-document.md) — Full Core GDD: first-60-seconds onboarding, controls (Desktop & Mobile), physics rules, Flipper-Chain system, Turn/Wave/Boss cadence, Overdrive gamble, and complete screen/UI wireframes.
- [`02-content-and-synergy-matrix.md`](docs/02-content-and-synergy-matrix.md) — Complete Content Bible: 12 Base Orbs, **16 Secret Fusion Orbs**, 12 Arena Contraptions, 18 Enemy/Obstacle archetypes, 5 Vault Worlds + 5 Multi-Part Bosses, and 14 Daily Heist Mutators.
- [`03-economy-balance-and-monetization.md`](docs/03-economy-balance-and-monetization.md) — Mathematical Balance & Revenue Architecture: HP/Damage/Gold formulas, Workshop permanent upgrade tree, SDK v3 ad placement map (Basic vs Full builds), retention loops, telemetry schema, and scenario revenue models.
- [`04-art-audio-and-ctr-package.md`](docs/04-art-audio-and-ctr-package.md) — Visual, Audio & Growth Bible: mascot & world art direction, 5 world color palettes, dual-native 16:9 / 9:16 layout specs, procedural WebAudio & juice table, high-CTR cover art briefs (1920×1080 / 800×1200 / 800×800), and frame-by-frame 15s silent hover preview storyboard.
- [`05-technical-architecture-and-roadmap.md`](docs/05-technical-architecture-and-roadmap.md) — Engineering & Production Blueprint: zero-dependency HTML5 Canvas 2D engine, deterministic `1/120s` swept physics, Overcharge entity cap, offscreen sprite atlas + typed-array particle pooling, CrazyGames SDK v3 integration & monotonic save merge contract, automated verification gates, and Two-Tier Basic→Full Launch roadmap.
- [`06-verification-and-final-lock.md`](docs/06-verification-and-final-lock.md) — **Self-Verification, Red-Team Proof & Final Design Lock Sign-Off:** Complete mathematical simulation proofs (HP/DPS/Gold curves, 10,000-run Monte Carlo Draft verification, swept physics & flipper timing proofs), all 12 discovered gaps & fixes, CrazyGames QA compliance matrix, and frozen Tier-1 / Tier-2 launch boundaries.

### Vendored Craft & Anti-Slop Skills (`skills/`)
- [`skills/README.md`](skills/README.md) — Complete catalog of 6 vetted GitHub open-source skills (MIT / Apache-2.0) + project orchestrator, ready for direct agent invocation during Phases 1–6 (0 bytes in game builds).
- [`skills/pinball-heist-craft/SKILL.md`](skills/pinball-heist-craft/SKILL.md) — Master Anti-AI-Slop & Anti-Robotic Craft Directive covering **Art/UI, Procedural WebAudio Music/SFX, Game Feel/Juice, and Copywriting**.

---

> **Current Status:** **PASS-4 SHIPPABLE BUILD (Tier-1 Basic Launch MVP Complete & Verified).** Playable single-file builds are generated in `dist/basic/index.html`, `dist/crazygames-basic/index.html`, `dist/crazygames-full/index.html`, and synced `Pinball-Heist.html`. All automated gates (`npm test`, `npm run build`, `npm run preflight`, `npm run verify`, `npm run perf`, `npm run balance`) pass — see [`ops/verification-report.md`](ops/verification-report.md) for Pass-4 checksums, simulation tables, and QA evidence.
