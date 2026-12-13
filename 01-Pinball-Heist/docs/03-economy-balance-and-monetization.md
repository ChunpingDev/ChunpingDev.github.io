# 03 · Mathematical Economy, Progression & CrazyGames Monetization Architecture

> **Core Commercial Rule:** Monetization NEVER feels like friction—it feels like **accelerating an already exhilarating machine**. Every curve below is mathematically closed so the player hits an exciting upgrade or unlock every **2.5 to 4 minutes** for the first hour, while keeping zero paywalls.

---

## 1. Core Combat & Scaling Formulas

### 1.1 Enemy HP Scaling (Simulation-Locked!)
Let $w \in \{1..5\}$ be the Vault World, $r \in \{1..5\}$ be the Wave inside the Vault, and $d \in \{1, 2, 3, ...\}$ be Overdrive Depth ($d = 1$ for normal heist):

$$\text{BaseCrateHP}(w, r, d) = \left\lfloor 24 \times (2.52)^{w-1} \times (1 + 0.42(r - 1)) \times (2.05)^{d-1} \right\rfloor$$

| Archetype Multiplier | Formula | Vault 1 (W1 / W4 / Boss) | Vault 3 (W1 / W4 / Boss) | Vault 5 (W1 / W4 / Boss) |
|---|---|---|---|---|
| Wooden Crate | `1.0×` | `24` / `54` / — | `152` / `344` / — | `967` / `2,187` / — |
| Armored Strongbox | `2.2×` | `53` / `119` / — | `334` / `757` / — | `2,127` / `4,811` / — |
| Elite / Golem (`2×2`) | `4.5×` | — / `243` / — | — / `1,548` / — | — / `9,842` / — |
| **Multi-Part Boss (Total)** | **`26.0×` Wave 5 Base** *(25% Lock L + 25% Lock R + 50% Core)* | **`1,664 HP`** *(416 + 416 + 832)* | **`10,608 HP`** *(2,652 + 2,652 + 5,304)* | **`67,418 HP`** *(16,854 + 16,854 + 33,710)* |
| **Overdrive Depth 2 Boss** | **`2.05×` Depth 1 Boss** | **`3,406 HP`** | **`21,762 HP`** | **`138,242 HP`** |

### 1.2 Verified Player DPS & Progression Pacing (Headless Physics Simulation Proof!)
- **Starter Shot (Minute 0):** `3 Brass Orbs × 9 DMG` passing once through starter `×2 Prism` (`6` orbs) with `1.20×` Good Flip (`3`-hit buff) / `1.55×` Crit Flip (`35ms` window, `0.75s` CD) and `1.35×` Gold Fever (`+2` bonus flips) → clears Wave 1 in `1.5` shots and defeats Vault 1 Boss (`1,664 HP`, marching 1 row/turn toward the Danger Line) in **`3.32` shots** (no-flip: `3.53` shots, `76%` clear rate).
- **Zero-Upgrade Headless Benchmark (`tools/balance-sim.cjs`, 25 runs/cell, `normal-2flip` baseline):**
  - Vault 1: **`100%`** clear rate (`3.32` boss shots) | Vault 2: **`44%`** clear rate (`4.64` boss shots) | Vault 3: **`0%`** clear rate (`crit-fever-spam` also `0%` zero-upgrade V3!).
- **Zero-Ad Basic Launch Progression (`25` multi-run campaigns, `normal-2flip`):**
  - First Clear per Vault: **V1 = Run 1.1** (~3m) → **V2 = Run 2.8** (~8m) → **V3 (Basic Launch Finale) = Run 6.6 (median Run 7, ~21m)** → Tier-2 targets: V4 ~Run 13 → V5 ~Run 20.
  - **Dead Runs = `0`** across Runs 1–10: every single run (including early breaches via progressive `80%/60%/30%` crack coins + Depth-1 salvage) affords at least 1 Workshop upgrade or Blueprint, while no single run buys out the shop (`max 9` purchases).

### 1.3 Exact Per-Entity Gold Drops & Heist Payouts

Let world gold multiplier $s(w) = (2.05)^{w-1}$, Loot Magnet multiplier $(1 + 0.09 L_{\text{magnet}})$, Fever kill bonus $1.2\times$, and Overdrive multiplier $M(d) \in \{1, 2, 3, 5\}$ for $d \in \{1, 2, 3, 4+\}$:
- **Exact Drop Values (progressive `15% / 20% / 20% / 45%` paid at `80% / 60% / 30% / 0%` HP):** Wooden Crate = `5 × s`, Armored Strongbox = `10 × s`, Elite/Golem = `20 × s`, Wave Clear Bonus = `⌊20 × s⌋`, Boss Lock/Tumbler = `18 × s`, Boss Core = `85 × s`, Golden Bell Ding = `⌊(4 + 2(Lv-1)) × s⌋`, Depth-1 Breach Salvage = `⌊75 × s⌋`.
- **100% Keep-on-Breach Rule:** Players ALWAYS keep **100% of coins collected during Depth 1** (plus Breach Salvage on real turn-end breach) even if enemies cross the Danger Line! Only the *extra Overdrive Bonus Multiplier* ($d \ge 2$) is put at risk during Double Down!

| World Clear | Zero-Upgrade Breach / Run Avg | Full Clear (Depth 1, No Ads) | Depth 2 Double Down (`×2`) | With `2× Haul` Rewarded Ad | Zero-Ad Runs to Clear (`normal-2flip`) |
|---|---|---|---|---|---|
| **Vault 1 (Copper Mill)** | `~571 G` (no-flip) | `~606 G` | `~1,212 G` | `~2,424 G` | **Run 1.1** (~3 min) |
| **Vault 2 (Emerald Mint)** | `~533–1,054 G` | `~1,305 G` | `~2,610 G` | `~5,220 G` | **Run 2.8** (~8 min) |
| **Vault 3 (Magma Foundry)** | `~776 G` (zero-upg breach) | `~2,943 G` | `~5,886 G` | `~11,772 G` | **Run 6.6 (med 7)** (~21 min) |
| **Vault 4 (Frost Observatory, Tier-2)** | `~1,550 G` | `~4,650 G` | `~9,300 G` | `~18,600 G` | **~Run 13** (~42 min) |
| **Vault 5 (Astral Mint, Tier-2)** | `~3,180 G` | `~9,540 G` | `~19,080 G` | `~38,160 G` | **~Run 20** (~65 min) |

---

## 2. Pip's Forge Workshop — Permanent Meta Upgrade Tree

**Golden Rule of Upgrade Pricing:** After **Run 1** (`~570–615 G`), the player can immediately afford **2–3 upgrades or their first Blueprint (`Furnace Anvil`, `350 G`, or `Frost Cube`, `320 G`)**! Cost growth follows $\text{Cost}(L) = \lfloor C_0 \times r^{L-1} \rfloor$.

### Pillar A: The Cannon Rig (Visually Evolves Every 5 Total Upgrades!)
| Upgrade | Max Lv | Base Cost $C_0$ | Growth $r$ | Effect per Level | Visual Rig Evolution |
|---|---|---|---|---|---|
| **Barrel Capacity** | `8` | `580 G` | `2.45` | `+1 Starting Orb` (3 → 11) | Single Brass Pipe → Twin Barrel → Gatling Organ → Golden Sun-Cannon |
| **Powder Charge** | `15` | `120 G` | `1.28` | `+7% Base Orb Damage` | Deeper muzzle flash & heavier recoil spring |
| **Brass Flippers** | `6` | `320 G` | `1.95` | `+0.25×` Crit Flipper DMG & `+1 Flip Charge` at Lv.2 / Lv.5 | Polished Brass → Neon-Edged Pistons → Prismatic Paddles |
| **Optic Laser Sight** | `4` | `160 G` | `1.80` | `+1 Preview Bounce` (2 → 6 bounces!) | Crisp golden dotted aim arc with impact rings |
| **Fever Turbine** | `8` | `200 G` | `1.42` | `+12%` Fever Fill Rate & `+0.6s` Fever Duration | Spinning brass flywheel mounted beside Pip |
| **Loot Magnet** | `10` | `160 G` | `1.36` | `+9%` Gold from all sources + wider coin pickup | Glowing gold-trimmed vacuum bag behind Pip |

### Pillar B: Blueprint Unlocks (High-Excitement Milestones)
- **Contraption Unlocks (8 unlockable beyond the 4 starters):** Cost range `350 G` (Furnace Anvil) → `850 G` (Grav-Turbine) → `1,800 G` (Portal Pair) → `4,500 G` (Multiplier Totem) → `12,000 G` (TNT Dispenser). Each unlock adds a **"NEW BLUEPRINT!"** celebratory card and guarantees it appears in your very next Heist Draft #1 so you can play with your new toy immediately!
- **Orb Unlocks (7 unlockable beyond the 5 starters):** Unlocked progressively across Vaults 1–4 + Gold purchase.
- **Starting Contraption Slot (2 unlockable perks):**
  - *Pre-Heat Lv.1 (`1,200 G`):* Start every Heist with 1 random unlocked Contraption already on the board!
  - *Master Architect Lv.2 (`15,000 G`):* Start every Heist with **1 chosen Favorite Contraption** pre-placed!

### Pillar C: Cosmetic Skins & Pip's Crew (Zero Pay-to-Win, Pure Retention Joy)
- **12 Unlockable Skins** (earned via Fusion Codex milestones, Boss clears, and 7-Day Streak): *Copper Apprentice Pip*, *Gilded Baron Pip*, *Molten Welder Pip*, *Frost Astronomer Pip*, *Prismatic Mastermind Pip*, plus custom Ball Trail themes (*Comet Gold*, *Neon Arcade*, *Rainbow Prism*).

---

## 3. CrazyGames SDK v3 Monetization Architecture

### Build Targets (Strict Separation for Basic vs Full Launch)

| Build Flag | Target Use | SDK Loaded | Ads Active | Cloud Save (`SDK.data`) |
|---|---|---|---|---|
| `--target=basic` | Offline / QA / Local Testing | No | No | `localStorage` only |
| `--target=crazygames --ads=off` | **Basic Launch Submission** | Yes (v3) | **Strictly Off** (all ad buttons hidden cleanly, no dead UI!) | Yes (`SDK.data` + mirror) |
| `--target=crazygames --ads=on` | **Full Launch Global Monetization** | Yes (v3) | **All 3 Formats Active** (Midgame + 5 Rewarded + Hub Banner) | Yes (`SDK.data` + mirror) |

### 3.1 Midgame (Interstitial) Placements
- **Exact Trigger Points (100% Natural Breaks):**
  1. Clicking **`BANK & UPGRADE`** or **`RETURN TO WORKSHOP`** after a Heist ends (Boss clear or Breach).
  2. Clicking **`DOUBLE DOWN (OVERDRIVE)`** between Vault Boss clear and Overdrive Depth 2/3/4.
  3. Clicking **`RETRY HEIST`** after a failed run (if not just revived).
- **Strictly Forbidden:** NEVER during aiming, NEVER while orbs are bouncing, NEVER on opening Settings/Codex/Workshop tabs, NEVER on Draft card picks.
- **Pacing:** Average Heist takes **2.5–3.5 minutes** → aligns naturally with CrazyGames' **3-minute automatic SDK cooldown** without feeling spammy.
- **Graceful Handling:** On `adStarted` → pause RAF physics loop + mute WebAudio `MasterGain` + show clean blocker overlay. On `adFinished` OR `adError` → unmute + proceed seamlessly with zero stuck states.

### 3.2 Five High-Desire Rewarded Ad Placements (Opt-In Only!)

| ID | Placement Name | Where It Appears | Exact Player Reward | Psychological Trigger | Expected Opt-In Rate |
|---|---|---|---|---|---|
| **R1** | **GREEDY DRAFT: TAKE ALL 3!** | Between-wave Draft (once per Heist, appears when ≥1 Rare/Fusion card is offered) | Claims **ALL THREE** draft cards instead of choosing 1! | Extreme power-fantasy + zero-regret FOMO | **30% – 45%** (Star performer!) |
| **R2** | **DOUBLE YOUR HAUL (2× GOLD)** | Post-Heist Receipt Screen (after Boss clear or haul ≥300 G) | Instantly multiplies total banked gold **`×2`**! | Immediate tangible Workshop upgrade acceleration | **25% – 38%** |
| **R3** | **EMERGENCY VAULT SHIELD** | On Danger Line Breach (max **1× per Heist**) | Blasts all enemies back **3 full rows**, clears hazards, grants **1 Overcharged Volley**! | Peak loss aversion (especially during ×2/×3 Overdrive!) | **35% – 55%** on deep runs |
| **R4** | **OVERCLOCK AIRDROP** | Optional pulsing golden crate inside Pip's Workshop (cooldown: 1 per 2 runs) | Starts next Heist with a **Lv.2 Golden `×2` Prism** OR **`+50% Gold Boost`**! | Anticipation & excitement before launching next heist | **15% – 25%** |
| **R5** | **DAILY BONUS KEY / BLACK MARKET REROLL** | Daily Heist end screen OR Workshop Blueprint Shop | Grants **+1 Daily Streak Bonus Chest** or refreshes Draft/Shop offers. | Completionist convenience | **10% – 18%** |

> **Anti-Exploit & Failure Safety:** If `adblock` is detected (`hasAdblock()`) or `adError` fires (cooldown/no-fill), gracefully hide/dim the button with a polite 1-line note (`Ad unavailable — continue free!`) and NEVER trap the user or withhold their base progress.

### 3.3 Display Banner Spec (Hub Only!)
- **Desktop (`≥960px` wide):** `300×250` responsive banner anchored inside a dedicated dark-slate brass-bezel frame in the bottom-right of **Pip's Forge Workshop** (minimum **16px clearance** from all buttons).
- **Mobile (`<960px` wide):** `320×50` anchored cleanly at the very bottom below the Workshop action bar (16px padding, zero overlap with Play button).
- **Mandatory Cleanup:** Call `SDK.banner.clearAllBanners()` immediately when launching any Heist (`gameplayStart()`). Banners NEVER appear during active gameplay.

---

## 4. Retention Loops & KPI Telemetry Schema

### D1 / D7 / D30 Retention Drivers
1. **D1 Hook (First 24 Hours):**
   - Player finishes Session 1 around **Vault 2–3** with **2–4/16 Fusions discovered** and **Portal Pair / Black Hole** visibly locked in the Workshop ("Just a bit more gold tomorrow!").
   - **7-Day Safe-Cracker Login Vault:** Day 1 (`300 G`), Day 2 (`Free Blueprint Unlock`), Day 3 (`1,000 G`), Day 4 (`Golden Trail Skin`), Day 5 (`2,500 G`), Day 6 (`Guaranteed Rare Fusion Start`), Day 7 (`Baron Pip Legendary Skin + 5,000 G`).
2. **D7+ Hook:**
   - **Daily Seeded Heist (`DAILY BLUEPRINT`)** with 14 rotating wild mutators + personal best & tier medals (Bronze / Silver / Gold / Mastermind).
   - **16-Fusion Codex Completionism** + **Overdrive Depth 5+ Score Chasing** (all persisted cross-device via CrazyGames `SDK.data`!).

### Scenario Revenue Model (Illustrative Sensitivity — Not Guaranteed Projections)
*Assumptions clearly labeled: Blended global eCPM varies heavily by Tier-1 share (US/UK/EU desktop video often $4–$10+, global blended $1.50–$4.50). Model assumes 22-minute average session yielding ~5.5 Midgame + ~2.8 Rewarded + Hub Banner impressions (~8.3 video impressions/session).*

| Scale Tier | Monthly Plays | Blended RPM (Net per 1,000 Plays, illustrative) | Illustrative Monthly Revenue | What Unlocks This Tier |
|---|---|---|---|---|
| **Solid Full Launch** | `250,000` | `$8 – $16` | `$2,000 – $4,000 / mo` | Clears Basic Launch cleanly; good category placement. |
| **Category Winner** | `1,500,000` | `$12 – $22` | `$18,000 – $33,000 / mo` | Top-10% CTR via A/B tested covers + 22+ min avg playtime + 18%+ D1. |
| **Breakout Portal Hit** | `5,000,000+` | `$15 – $28` | `$75,000 – $140,000+ / mo` | Homepage/Trending slot + organic Shorts/YouTube clips of Overcharge cascades + localized 9-language reach. |

### Optional Local Debug / QA Telemetry Events
Track cleanly in memory (exported via `?debug=1` CSV during QA; zero unauthorized third-party trackers in production!):
- `session_start`, `first_shot_ms`, `wave_clear`, `contraption_placed`, `crit_flip_hit`, `overcharge_peak`, `fusion_discovered`, `boss_clear`, `heist_choice` (`bank` vs `double_down`), `breach_wave`, `workshop_purchase`, `ad_offer_shown`, `ad_completed`, `ad_error`.
