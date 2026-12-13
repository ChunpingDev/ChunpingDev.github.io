# 01 · Complete Game Design Document (GDD) — *PINBALL HEIST*

---

## 1. High-Level Game Loop Overview

```text
┌───────────────────────────────────────────────────────────────────────────┐
│  [1] FRAME 1 LIVE VAULT (Zero Menu Gate)                                  │
│      Aim Brass Cannon (Drag or Click) → Fire Volley of Custom Orbs        │
│                              │                                            │
│                              ▼                                            │
│  [2] ACTIVE BOUNCE PHASE (5–12s Kinetic Spectacle)                        │
│      Orbs ricochet through Enemies + Player-Placed Contraptions           │
│      (×2 Prisms, Tesla Bumpers, Turbines, Anvils, Portals, Gold Bells)    │
│      → Returning Orbs flash GOLD in Flipper Zone                          │
│      → Tap / Space / Click = CRIT FLIPPER SLAM! (Re-launches orbs ×1.5–3) │
│      → Excess Orbs (>64) merge into OVERCHARGE ×2/×4/×16!                 │
│                              │                                            │
│                              ▼                                            │
│  [3] TURN ADVANCE & WAVE CLEAR (Every 15–35s)                             │
│      Surviving enemies march 1 row down (Telegraphed threat arrows)       │
│      Wave Cleared → 3-Card HEIST DRAFT (Orb / Contraption / Fusion)       │
│      [Optional Rewarded Ad: "GREEDY DRAFT — TAKE ALL 3!"]                 │
│      Place new Contraption (1-tap Sweet Spot OR free drag-drop)           │
│                              │                                            │
│               (Waves 1 → 2 → 3 → 4 → 5: MULTI-PART BOSS VAULT)            │
│                              ▼                                            │
│  [4] THE HEIST DILEMMA (Every 2.5–3.5 mins — Natural Midgame Ad Break)    │
│      Boss Vault Shatters! Massive Coin Fountain!                          │
│      ├─► [A] BANK & UPGRADE → Enter Workshop (+ Optional 2× Haul Ad)      │
│      └─► [B] DOUBLE DOWN → Overdrive Depth (×2 / ×3 / ×5 Loot Gamble!)    │
│                              │                                            │
│                              ▼                                            │
│  [5] PIP'S FORGE WORKSHOP (Permanent Meta Progression)                    │
│      Upgrade Cannon Rig (Visually Evolves!) · Unlock Blueprints           │
│      Browse 16-Fusion Codex · Unlock Vaults 2–5 · Play Daily Heist        │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 2. First 60 Seconds: Zero-Friction Onboarding Script

CrazyGames conversion lives or dies in the first 15 seconds. There is **NO title screen popup, NO story cutscene, NO modal tutorial text wall**.

| Timestamp | Exact Player Experience | Design Purpose |
|---|---|---|
| **0.0s – 1.2s** | Lightweight `<1.5 MB` load completes; `SDK.game.gameplayStart()` fires immediately as **Vault 1 (Copper Mill), Wave 1** animates smoothly in. | Maximizes CrazyGames load-to-play conversion (>88%). |
| **1.2s – 3.0s** | Pip grins beside the gleaming Brass Cannon at the bottom. A pre-placed glowing **`×2 PRISM`** sits dead-center below **two red TNT Barrels** flanked by 4 wooden Loot Crates. A soft golden dotted aim arc gently sweeps across the Prism with a subtle diegetic prompt: **`DRAG OR CLICK TO FIRE`**. | Teaches aiming AND the `×2` multiplication mechanic visually with zero sentences. |
| **3.0s – 9.0s** | Player fires 3 Brass Orbs → passes through `×2 Prism` → splits to **6 orbs** → detonates both TNT Barrels → screen micro-shakes, crates shatter, gold coins fountain out and magnet-zip into the Vault Bag with an ascending pentatonic chime (`C–D–E–G–A–C!`). **WAVE 1 CLEARED!** | Guaranteed huge dopamine explosion inside the first 10 seconds! |
| **9.0s – 18.0s** | **First Heist Draft** fans out 3 large glossy cards: **`⚡ TESLA BUMPER`** *(Contraption)*, **`⚙️ SAWBLADE ORB`** *(+2 Orbs)*, **`💰 GOLDEN BELL`** *(Contraption)*. If player taps a Contraption, **3 glowing green Sweet-Spot rings** pulse on the arena floor (`TAP TO INSTALL — OR DRAG ANYWHERE`). 1 tap installs it with a metallic *KA-CHUNK!* and spark ring. | Teaches board-building in 1 click without cognitive overload. |
| **18.0s – 40.0s** | **Wave 2**: First wave with descending Armored Crates. As the first orb drops toward the bottom drain, time slows 40% for 0.6s with a bold golden flash on the bottom paddles: **`CLICK / SPACE — FLIP!`** Hitting it snaps the Brass Flippers upward with a thunderous *CLACK-BOOM!* (`CRIT RETURN ×2!`), obliterating the wave. | Teaches active **Crit Flipper Slam** via unmistakable muscle-memory moment. |
| **40.0s – 60.0s** | **Wave 3**: Introduces the first **Synergy Hint Glow** on a draft card (`✨ FUSES WITH SAWBLADE!` or `⚡ BOOSTS TESLA BUMPER!`). Player experiences their first deliberate combo build before approaching the Wave 5 Boss. | Hooks the player into build-crafting curiosity before Minute 1 ends. |

---

## 3. Controls & Ergonomics (Desktop + Mobile Dual-Native)

Every interaction works with **one mouse OR one thumb**—zero mandatory keyboard shortcuts, zero multi-touch gestures.

| Action | Desktop (Mouse / Trackpad + Optional Keyboard) | Mobile (Touchscreen) |
|---|---|---|
| **Aim Cannon** | Move cursor anywhere over the Vault OR click-and-drag backward/forward (auto-detects direct-aim vs slingshot preference, toggleable in Settings). Live predictive dotted laser shows **2 full bounces** (upgradeable to 3–4 bounces!). | Touch and drag anywhere in the lower half or arena. **48px vertical finger-offset** ensures your thumb NEVER hides the cannon or aim line. Release to fire; drag below the cannon rail to cancel aim cleanly. |
| **Fire Volley** | Left-Click release (`pointerup` during `AIMING`) or `Space` / `Enter`. Ignored by Flipper logic on that same release event so launching NEVER triggers an accidental flip! | Finger release (`pointerup` during `AIMING`). |
| **Crit Flipper Slam** | **`pointerdown` anywhere on the arena** OR **`Space`** while `state === 'IN_FLIGHT'`. UI buttons call `stopPropagation()`. **Forgiving Dry-Flip Rule:** Clicking when zero orbs are inside `y ≥ 540` plays a crisp mechanical *dry-flip snap* (`280ms` CD) **without consuming a Flipper Charge**—charges only deduct when striking ≥1 orb! | **Tap anywhere on the arena** while `state === 'IN_FLIGHT'` (same Forgiving Dry-Flip Rule!). |
| **Place / Relocate Contraption** | Tap a highlighted green Sweet-Spot socket for instant placement, OR drag freely anywhere in the valid Contraption Grid (**Rows 4–7**). Between waves you may freely drag-reposition **1 existing contraption** for free! | Identical 1-tap Sweet-Spot OR drag-and-drop with magnified placement ring above finger. |
| **Turbo / Recall** | Click **`2× / RECALL`** lever (or press `R` / `F`). Auto-Turbo also engages smoothly at `t = 5.0s`. | Large thumb-safe button on bottom right bar. |
| **Escape / Pause** | Never bind `Escape` (reserved by CrazyGames fullscreen host!). Use dedicated **`||` Pause button** or `P`. | Top-right Pause icon. |

---

## 4. Core Physics & Combat Rules

### 4.1 Arena Geometry & Grid
- **Logical Coordinate Space:** `600 × 750` units (`4:5` aspect ratio), crisp vector-scaled to any screen DPR (`1×` to `2×` capped for Chromebook GPU savings).
- **Grid Structure:** **8 columns × 10 rows** (`70 × 70` unit cells with `20px` side steel walls and `50px` top vault header).
  - **Row 0 (Spawn Ceiling):** New wave enemies slide smoothly out from behind heavy steel vault shutters.
  - **Rows 1 – 8 (Active Battlefield):** Enemies advance 1 row down after each completed volley. **Row 8 (`y = 610..680`)** is strictly kept free of Contraptions as the high-visibility **Breach Warning & Upper Flipper Sightline** row.
  - **Rows 4 – 7 (Contraption Build Zone — 32 Buildable Tiles, `y = 330..610`):** Player-placed Contraptions live here! **Retaliation & Auto-Hop Spatial Rule (Zero Overlap Bugs!):** Enemies NEVER occupy the exact same hitbox cell as a Contraption. When an advancing enemy steps into a tile containing a Contraption, the enemy immediately takes a bonus **Contraption Retaliation Hit** (`25%` of contraption effect + spark burst), and the Contraption pneumatically **hops 1 tile laterally/downward** into the nearest open tile in Rows 4–7 (or temporarily retracts into a spring-slot for 1 turn if all nearby cells are full, popping back up the moment space opens—NEVER destroyed and NEVER exploitable as an infinite block wall!).
  - **Row 9 (Danger Line, Angled Aprons & Crit Flipper Assembly, `y = 680..750`):** Striped hazard tape at `y = 680`. If any surviving enemy crosses below Row 8 at turn end → **VAULT BREACH!** Cannon sits centered at `(300, 725)` between Left (`x = 195..265`) and Right (`x = 335..405`) Brass Flippers, flanked by sloped outer brass aprons (`x = 20..195` & `405..580`) that naturally funnel falling orbs across the flipper blades.

### 4.2 Volley Launch & Ricochet Physics
- **Launch Cadence & One-Way Grace:** Orbs fire in a crisp rhythmic stream spaced **75 ms apart** from `(300, 725)` along the exact aimed angle (`12°` minimum elevation). **One-Way Launch Grace:** Freshly launched orbs (`vy < 0`, `age < 0.35s`) pass cleanly through the resting Flipper assembly so even `12°` low bank shots NEVER clip your own flippers!
- **Base Speed & Anti-Stall:** Base speed `780 u/s` (bumper impulse clamp `1,250 u/s`). At `1/120s` substeps, max displacement is `10.42u < orbRadius (13u)`—mathematically zero tunneling! Minimum vertical velocity clamped to `|vy| ≥ 0.14 × speed` after any wall bounce (worst-case arena cross `5.77s`, well inside Auto-Turbo).
- **Elasticity & Speed Modulation:**
  - Standard Enemy/Wall bounce: coefficient `1.0` (maintains crisp arcade pace).
  - **Bumper Contraptions** (`Tesla Bumper`, `Grinder Wheel`, `Spring Trampoline`): instant **+25% impulse kick** (clamped to `1,250 u/s`) + radial shockwave + `18 ms` micro-hitstop on crit!
  - **Gravity:** Ultra-light downward pull (`220 u/s²`)—light enough that shots slice cleanly across the entire vault like a brick-breaker, strong enough that balls arc gracefully back toward your **Crit Flippers** like real pinball!

### 4.3 The Signature Mechanic: CRIT FLIPPER SLAM (Human-Tuned `447ms` Window!)
This is the heartbeat that makes *Pinball Heist* feel **alive** compared to passive brick-breakers:
- **Zero-Punishment Drain:** If an orb falls past the flippers untouched, it smoothly vacuums back into Pip's Cannon magazine with a pleasant pneumatic *THWUP*. No lives lost!
- **Magnetic Catch Zone (`y = 560..735`, height `175px`) & No-SDTM Kicker:**
  - When a falling orb (`vy > 0`) enters `y ≥ 560`, an invisible **Magnetic Catch Field** smoothly caps downward drain velocity at **`vy ≤ 620 u/s`** (with a soft amber glow), giving players **`282ms` visual transit + `120ms` active Flipper Sweep + `45ms` pre-contact input buffer = `447ms` total forgiving window**!
  - During the `120ms` active flip sweep, BOTH Twin Flippers snap upward **simultaneously with a Central Pop-Up Brass Kicker** spanning the center cannon gap (`x = 265..335`), guaranteeing **ZERO unsaveable "straight-down-the-middle (SDTM)" drains** when timed well!
- **Hit Tiers & Charges:**
  - **GOOD FLIP** (orb in outer Magnetic Catch Zone): Relaunches orb upward at `+30% speed`, **`×1.5 DMG`**, resets its contraption cooldowns!
  - **PERFECT GOLD CRIT FLIP** (orb in inner `110ms` golden tip zone): Brief **`35 ms` hitstop**, blinding gold spark arc, loud brass *CLANG-DING!*, launches orb at `+50% speed`, **`×2.5 DMG`**, and grants **`+15% FEVER`**!
  - **Charges per Shot:** Start each shot with **2 Flipper Charges** (displayed as 2 glowing brass pistons flanking the cannon; upgradeable to 4 in Workshop, and **Golden Bells** restore +1 Charge mid-flight!). Empty dry-flips do **not** consume charges!
  - **Turn End:** Once all active orbs return to the drain (or **Magnet Recall** is pressed), surviving enemies march 1 row down and your Cannon reloads for the next shot!

### 4.4 Overcharge Fusion Cap & Fever Overdrive
1. **OVERCHARGE (Anti-Lag = Maximum Hype):**
   - Max simultaneous physical orbs on screen: **64 (Desktop) / 48 (Mobile)**.
   - Whenever a `×2 Prism` or `Splitter Orb` would spawn an orb above the cap, it **fuses into the triggering orb** instead:
     - Orb radius grows `+15%`, aura shifts **Gold → Blazing White-Gold → Prismatic**, damage multiplies **`×2` (`×2 → ×4 → ×8 → ×16 → ×32...`)**, and a punchy callout pops: **`⚡ OVERCHARGE ×8!`**
   - Result: Rock-solid 60fps on every device *and* players actively engineer builds to hit Overcharge!
2. **FEVER OVERDRIVE BAR:**
   - Every hit, bumper ding, bell chime, and Crit Flip fills the **Brass Pressure / Fever Gauge** (0 → 100%).
   - At 100%, **GOLD FEVER (8 seconds)** erupts:
     - Background spotlights spin gold, tempo layers kick into the procedural WebAudio synth, **every single orb deals `×2 DMG`**, **every enemy hit spits bonus gold coins**, and **Flipper Charges are UNLIMITED** for the duration!

---

## 5. Heist Structure, Boss Cadence & The "Double Down" Gamble

### Standard Heist Flow (Target Duration: 2.5 – 3.5 Minutes)

| Wave | Composition & Pacing | Duration | Post-Wave Beat |
|---|---|---|---|
| **Wave 1** | Warm-up formation + 1–2 TNT Barrels + low-HP Loot Crates | 15–25s | **Draft #1** (Guaranteed 1 Contraption + 1 Orb + 1 Synergy card) |
| **Wave 2** | Introduces World's signature enemy + Treasure Chest | 25–35s | **Draft #2** (3 cards; first chance at **Greedy Draft: Take All 3** Rewarded Ad if Rare/Epic spawns!) |
| **Wave 3** | Mid-Heist Surge (Elite Armored Vault-Bot + Golden Piggy Bonus Target) | 30–40s | **Draft #3 + Free Forge Fuse Check!** (If player owns a valid Fusion pair, a glowing **`🔥 FUSION READY!`** anvil card appears!) |
| **Wave 4** | High-Density Formation (Tests player's pinball machine!) | 30–45s | **Draft #4** (Guaranteed High-Tier Contraption Upgrade OR Fusion Card) |
| **Wave 5** | **👑 MULTI-PART BOSS VAULT** (e.g., *The Gear-Golem Safe* with destructible Shield Locks + exposed Core + minion spawns) | 45–65s | **BOSS SHATTER!** `happytime()` fireworks + massive physical coin avalanche! |

### The Heist Dilemma (Post-Boss Climax)
When the Boss Vault shatters, a gleaming **Heist Loot Chest** slams onto the center of the screen showing your earned haul (e.g., `1,850 GOLD`) and two dramatic levers:

1. **`💰 BANK & UPGRADE` (Safe Getaway)**
   - Keeps **100% of earned gold** + unlocks next Vault Tier (if first clear).
   - Offers optional **`📺 WATCH AD: 2× HAUL (+1,850 GOLD)`** right on the receipt card!
   - Smooth transition to **Pip's Forge Workshop** (triggers CrazyGames Midgame Ad check if ≥3 min elapsed since last midgame!).
2. **`🔥 DOUBLE DOWN — OVERDRIVE DEPTH 2! (×2 LOOT)` (High-Stakes Gamble)**
   - Keeps your **ENTIRE current pinball board, contraptions, fused orbs, and upgrades**!
   - Launches immediately into a brutal, thrilling 3-wave **Overdrive Encore** (Depth 2 = `×2` loot multiplier, Depth 3 = `×3`, Depth 4 = `×5`!) with elite bosses and insane score scaling!
   - **The Catch:** Your **Base Clear Loot (100%) is ALWAYS safe**, while your **Overdrive Bonus Multiplier Pile** is *at risk* if enemies breach the Danger Line—making the **Emergency Vault Shield (Revive Ad)** feel electric and completely fair!

---

## 6. Screen Architecture & Wireframes

### Desktop 16:9 Landscape (`1280×720` / `800×450`) — Diegetic Workshop Framing
```text
┌───────────────────┬───────────────────────────────────────┬───────────────────┐
│  LEFT WING (24%)  │         CORE VAULT ARENA (52%)        │  RIGHT WING (24%) │
│  [AMMO & SYNERGY] │              (4:5 Ratio)              │ [INTEL & CONTROLS]│
├───────────────────┤ ┌───────────────────────────────────┐ ├───────────────────┤
│ 💰 GOLD: 1,420    │ │ [VAULT 1: COPPER MILL]  WAVE 3/5  │ │ 🗺️ HEIST MAP      │
│ 🔥 FEVER [████░░] │ ├───────────────────────────────────┤ │  ● W1  ● W2  ◉ W3 │
│ ⚡ COMBO: ×14     │ │   [TNT]  [CRATE]  [ARMOR]  [TNT]  │ │  ○ W4  👑 BOSS    │
│                   │ │      \     /                      │ ├───────────────────┤
│ 🎯 VOLLEY QUEUE   │ │    [×2 PRISM]   (⚡ TESLA)         │ │ ⚙️ CONTRAPTIONS   │
│  [⚙][⚙][🔥][⚡][⚪]│ │         \     /                   │ │  ×2 Prism (Lv.2)  │
│  (12 Orbs Loaded) │ │      (💰 BELL)   (🧲 TURBINE)      │ │  ⚡ Tesla  (Lv.1) │
│                   │ │                                   │ │  💰 Bell   (Lv.1) │
│ ✨ FUSION TRACKER │ │ -------- DANGER LINE ------------ │ │  (Hover to ping)  │
│  ⚙ + 🔥 = READY!  │ │    [FLIPPER]  [🔫]  [FLIPPER]     │ ├───────────────────┤
│  ⚡ + ❄ = 1/2     │ │     (⚡⚡ 2 FLIP CHARGES)          │ │ [⏩ TURBO / RECALL]│
│                   │ └───────────────────────────────────┘ │ [🔊] [⚙️] [||]    │
│ [📖 CODEX 4/16]   │                                       │ (Hub Only:        │
│                   │                                       │  300×250 Banner)  │
└───────────────────┴───────────────────────────────────────┴───────────────────┘
```

### Mobile 9:16 Portrait (`390×844` / `360×640`) — Full-Width Edge-to-Edge
```text
┌─────────────────────────────┐
│ W3/5  💰1,420  🔥[████░] || │  ← Compact Top Bar (44px)
├─────────────────────────────┤
│                             │
│    [TNT] [CRATE] [ARMOR]    │
│                             │
│      [×2 PRISM]  (⚡TESLA)   │  ← Edge-to-Edge 4:5 Arena
│                             │     (Full Width, Max Visibility)
│       (💰BELL)  (🧲TURB)     │
│                             │
│ ------ DANGER LINE -------- │
│   [FLIPPER] [🔫] [FLIPPER]  │
├─────────────────────────────┤
│ [⚙⚙🔥⚡⚪] ×14  [⏩ RECALL]  │  ← Thumb-Safe Control Strip (64px)
│   (Touch Drag Aim Zone)     │     (Hub Only: 320×50 Bottom Banner)
└─────────────────────────────┘
```

### Key Non-Gameplay Screens (All Instant Transitions, Zero Clutter)
1. **Heist Draft Overlay:** Transparent dimmed backdrop so you STILL see your live arena layout while choosing 1 of 3 cards! Includes visual **Synergy Badges** (`✨ FUSES WITH SAW!`) and optional **`📺 TAKE ALL 3!`** golden button.
2. **Pip's Forge Workshop (Hub):** Animated sunlit brass workshop showing Pip next to your evolving Cannon Rig, with 4 clean tabs: **`CANNON`** (permanent stats + visual rig tiers), **`BLUEPRINTS`** (unlock/upgrade contraptions & orbs), **`VAULTS`** (5 worlds + Daily Heist banner), and **`CODEX`** (16 Fusion silhouettes + achievements/skins).
3. **Settings Drawer:** Volume sliders (SFX / Music), Reduced Screen-Shake toggle, Aim Style toggle (Direct Aim vs Slingshot Pull), Colorblind Shape-Badges toggle, Language selector (9 European/Global languages: EN, ES, PT, FR, DE, IT, PL, TR, RU — zero English-only lock!), Cloud Save status indicator.
