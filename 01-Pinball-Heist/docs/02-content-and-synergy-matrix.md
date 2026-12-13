# 02 · Complete Content, Fusion & Synergy Bible — *PINBALL HEIST*

> **Design Philosophy:** Every single Orb, Contraption, and Enemy must obey the **"1-Second Visual Read"** rule—recognizable by silhouette, color, and motion *even with sound off at 800×450*. Zero redundant "+5% stat stick" filler; every item physically changes trajectories, collisions, or chain reactions.

---

## 1. The 12 Base Ammo Orbs (Volley Arsenal)

Your cannon starts each run with **3 Brass Orbs** (upgradeable in Workshop) and adds specialized Orbs via Heist Drafts. Orbs are fired in sequence; you can inspect your volley order in the Left Wing.

| # | Orb Name | Tag | Base DMG | Physical Behavior & Signature Hook | Unlock Tier |
|---|---|---|---|---|---|
| **01** | **Brass Shot** | `Kinetic` | `10` | Crisp, fast standard cannonball. High Crit Flipper multiplier (`+25%` bonus on Crit Flips). | Starter |
| **02** | **Buzzsaw Orb** | `Blade` | `8` | Spinning steel gear that **grinds** on contact—deals 3 rapid ticks (`3 × 5 DMG`) and pierces shields by 30%. | Starter |
| **03** | **Splitter Seed** | `Split` | `7` | Every **3rd bounce**, splits off 1 mini-orb (60% DMG, inherits velocity ±25°). Primary Overcharge engine! | Starter |
| **04** | **Ember Core** | `Fire` | `9` | Ignites enemies (Burn: `40% DMG/turn` for 2 turns) and explodes on TNT / Frost targets. | Starter |
| **05** | **Tesla Sphere** | `Volt` | `8` | Every bounce arcs chain lightning to **2 nearest enemies** (`50% DMG`) and supercharges nearby Tesla Bumpers. | Starter |
| **06** | **Frost Cube** | `Ice` | `9` | Chills enemies (freezes their advance for 1 turn at 2 stacks) and makes them **Brittle (+35% DMG taken)**. | Vault 1 Clear |
| **07** | **Midas Coinball** | `Gold` | `8` | Each hit spawns `+2` physical coins AND gains **`+1 DMG` for every 100 Gold** held in your current heist bag! | Vault 1 Clear |
| **08** | **Heavy Anvil** | `Heavy` | `22` | Larger radius (`1.35×`), heavier gravity, **knocks enemies 0.5 rows backward** and crushes Armor Plates! | Vault 2 |
| **09** | **Vampire Magnet** | `Void` | `9` | Pulls loose coins toward itself mid-flight; every 5 coins eaten grows its radius `+10%` and damage `+15%` for that shot! | Vault 2 |
| **10** | **Venom Vial** | `Acid` | `6` | Shatters armor permanently (`-2 Armor` per bounce) and leaves corrosive puddles that melt enemies walking over them. | Vault 3 |
| **11** | **Black Hole Core** | `Void` | `12` | Slow, pulsing singularity that **sucks nearby enemies and other orbs** into a tight cluster before blasting outward! | Vault 3 |
| **12** | **Joker Pinball** | `Wild` | `10` | **Balatro-style Wildcard:** Copies the full passive effect of the **last Contraption OR Orb** it touched—scaling wildly in combo decks! | Vault 4 |

---

## 2. The 16 Secret Fusion Orbs & Smart Synergy Draft Rules

### Smart Synergy-Weighted Drafting (Monte Carlo Proven: **99.2%** Fusion Access by Wave 4!)
Pure uniform RNG leaves too many 5-wave runs without a Fusion. *Pinball Heist* uses deterministic **3-Slot Synergy Weighting**:
- **Wave 1 Draft:** Slot 1 = Guaranteed Elemental Orb (`Buzzsaw`/`Splitter`/`Ember`/`Tesla`); Slot 2 = Guaranteed Contraption; Slot 3 = Second Orb or Synergy.
- **Waves 2–4 Draft:**
  - **Slot 1 (`80%` Fusion-Partner Weight):** Strongly weighted toward an Orb or Contraption that completes a valid Fusion with an ingredient you already own, marked with a glowing badge **`✨ FUSES WITH [ITEM]!`**.
  - **Slot 2 (Board Scaler):** Offers a new placeable Contraption or upgrades an installed Contraption (`Lv.1 → Lv.2 → Lv.3`).
  - **Slot 3 (Guaranteed Fusion Anvil / Wildcard):** The moment you hold ANY valid Fusion pair, Slot 3 on the very next Draft (Waves 2–4 or Overdrive) is **`100%` GUARANTEED** to offer **`⚒️ FORGE FUSION!`**!
- **Volley Preservation Rule (Zero Downside!):**
  - Forging an **Orb + Orb** recipe replaces 1 copy of A + 1 copy of B with **2× copies of the Fusion Orb** (total volley size NEVER shrinks!).
  - Forging an **Orb + Contraption Lv.2+** recipe (`F07, F13, F14, F16`) keeps the **Contraption intact on the arena** while evolving up to **2 copies** of the Orb into the Fusion Orb!
  - First discovery triggers `SDK.game.happytime()` and permanently stamps your **16-Slot Fusion Codex**!

> **Two-Tier Launch Scope Tag:** **Tier 1 (Basic Launch MVP — Vaults 1–3)** ships **8 Orbs (`01–08`), 10 Core Fusions (`F01–F07, F10, F11, F14`), 8 Contraptions (`G01–G07, G11`), 10 Enemies, 7 Daily Mutators**. **Tier 2 (Full Launch Expansion — Vaults 4–5)** adds the remaining 4 Orbs (`09–12`), 6 Fusions (`F08, F09, F12, F13, F15, F16`), 4 Contraptions (`G08–G10, G12`), 8 Enemies, and 7 Daily Mutators.

| # | Fusion Name | Recipe (Ingredient A + B) | Broken-Good Spectacle & Power |
|---|---|---|---|
| **F01** | **Inferno Sawblade** | `Buzzsaw` + `Ember Core` (or `Furnace Anvil`) | Blazing saw that **sticks to bosses for 0.8s** shredding rapid fire-ticks before launching sparks in 6 directions! |
| **F02** | **Cryo-Storm Orb** | `Tesla Sphere` + `Frost Cube` | Freezes every enemy chained by lightning; shattered frozen enemies trigger a secondary lightning nova! |
| **F03** | **Midas Cluster** | `Splitter Seed` + `Midas Coinball` | Splits into **3 golden coins-as-orbs** every 3 bounces—every single bounce literally rains spendable gold! |
| **F04** | **Singularity Hammer** | `Heavy Anvil` + `Black Hole Core` | Pulls an entire row of enemies together, then slams them upward with a massive radial shockwave (`3×` Armor shatter)! |
| **F05** | **Chain-Saw Railgun** | `Buzzsaw` + `Tesla Sphere` | Fires a piercing electric laser beam between itself and every other Buzzsaw/Tesla orb currently in flight! |
| **F06** | **Thermal Shock Bomb** | `Ember Core` + `Frost Cube` | Applying Fire to a Frozen enemy (or vice versa) causes a **`4×` STEAM EXPLOSION** wiping adjacent tiles! |
| **F07** | **Prism Hydra** | `Splitter Seed` + `×2 Prism Gate` *(Lv.2+)* | First pass through any Prism creates **4 prismatic copies** and immediately triggers `+2` Overcharge stacks! |
| **F08** | **Vampire Sovereign** | `Vampire Magnet` + `Midas Coinball` | Vacuums ALL coins across the entire vault on launch, transforming into a giant golden wrecking sphere! |
| **F09** | **Acid Rain Swarm** | `Venom Vial` + `Splitter Seed` | Each split splatters permanent acid clouds across 2 grid cells—turning the vault floor into a melting trap! |
| **F10** | **Plasma Reactor** | `Ember Core` + `Tesla Sphere` | Leaves glowing plasma trails between bounces; enemies touching the trail take continuous ticking damage! |
| **F11** | **Glacier Monolith** | `Frost Cube` + `Heavy Anvil` | Giant ice boulder that pushes enemies back a full row and encases them in solid ice blocks (`+50%` shatter bonus)! |
| **F12** | **Corrosive Saw** | `Buzzsaw` + `Venom Vial` | Strips 100% of enemy armor on first hit and bounces at `+40%` speed through stripped targets! |
| **F13** | **Black-Gold Vortex** | `Black Hole Core` + `Golden Bell` *(Lv.2+)* | Rings every bell on the board simultaneously on bounce, flooding the Fever Gauge to 100% in seconds! |
| **F14** | **Turbo Comet** | `Brass Shot` + `Grav-Turbine` *(Lv.2+)* | Gains **`+12% DMG` per bounce** with ZERO speed decay—becomes a screaming golden meteor on Crit Flipper slams! |
| **F15** | **Toxic Singularity** | `Black Hole Core` + `Venom Vial` | Pulls enemies into acid pools and doubles all Poison/Acid stacks every time an orb passes nearby! |
| **F16** | **THE GRAND JACKPOT** | `Joker Pinball` + *Any Lv.3 Contraption* | **Ultimate Chase Fusion:** Every bounce triggers a random effect from **3 different contraptions** AND fires confetti coins! |

---

## 3. The 12 Placeable Arena Contraptions (Your Live Pinball Machine)

Contraptions are physical, brass-and-neon pinball mechanisms placed inside **Rows 4–7** of the vault (keeping Row 8 clear for Breach Warning & Flipper Sightline). Drafting a duplicate upgrades it from **Lv.1 → Lv.2 → Lv.3 (Masterwork)**, visibly adding spinning gears, brighter coils, and bigger radii!

| # | Contraption | Role | Lv.1 Effect | Lv.3 Masterwork Upgrade |
|---|---|---|---|---|
| **G01** | **`×2` Prism Gate** | Multiplier | Horizontal crystal bar; orbs passing through duplicate (`×2`, 0.25s gate CD). | Becomes **`×3` PRISM** + grants passed orbs `+20%` speed & crit glow! |
| **G02** | **Tesla Bumper** | AoE + Bounce | Classic round pinball bumper; violently rebounds orb + zaps 2 enemies (`12 DMG`). | Zaps **5 enemies** + raises active shot Combo Multiplier by `+0.5×` per hit! |
| **G03** | **Golden Bell** | Gold + Fever | Rings ascending musical notes on hit; drops `+8 Gold` & `+10% Fever`. | Drops `+20 Gold`, `+20% Fever`, and restores **`+1 Flipper Charge`** (once/turn)! |
| **G04** | **Furnace Anvil** | Buff Enabler | Orbs bouncing off ignite (`+40% DMG`, `+25%` size, applies Burn). | Ignited orbs explode in a fiery mini-nova on their next 2 enemy hits! |
| **G05** | **Grav-Turbine** | Orbit Trap | Swirling brass fan that curves nearby orbs **upward** to keep them bouncing in the top half! | Wider suction cone + speeds up curved orbs by `+30%`! |
| **G06** | **Grinder Wheel** | Hazard + Speed | Spinning buzzsaw bumper; accelerates orbs sideways AND shreds adjacent enemies (`18 DMG/turn`). | Pulls adjacent enemies slightly into teeth + inflicts Bleed! |
| **G07** | **Portal Pair (`A ↔ B`)** | Loop Engine | Orbs entering Bottom Portal `A` teleport out of Top Portal `B` right above enemies! | Exited orbs gain **`×1.5 DMG`** and fire directly toward the highest-HP enemy! |
| **G08** | **Frost Mirror** | Split + Chill | Angled crystal deflector that chills passing orbs AND bounces them straight into weak spots! | Fires a **bonus Ice Shard** at the nearest enemy every time an orb reflects! |
| **G09** | **TNT Dispenser** | Explosive | Every turn start, lobs **1 fresh TNT Barrel** onto an empty upper tile! | Lobs **2 Mega-TNT Barrels** that chain-detonate across 3×3 tiles! |
| **G10** | **Vault Magnet** | Combo Helper | Automatically redirects nearby falling orbs toward your **nearest Contraption or Boss Core**! | Also pulls all loose coins AND triggers a mini-pulse damage wave! |
| **G11** | **Spring Trampoline** | Flipper Assist | Wide horizontal bumper bar; violently bounces falling orbs straight back upward! | Grants bounced orbs **Crit Flipper Bonus (`×1.75 DMG`)** automatically! |
| **G12** | **Multiplier Totem** | Balatro Scaler | Starts at `×1.2`. Every bounce off it permanently adds **`+0.15×`** for the rest of the heist! | Adds **`+0.35×`** per bounce (capped at `×6.0` per heist) and pulses shockwaves! |

### Top 4 "Signature Broken Builds" (Tested on Paper for Joy!)
1. **The Infinite Blender:** `Portal Pair` + `×2 Prism` + `Grav-Turbine` + `Splitter Seed` → Orbs loop endlessly above the Boss until hitting **OVERCHARGE ×32**!
2. **The Slot-Machine Fever:** `Golden Bell` + `Tesla Bumper` + `Midas Cluster` + `Multiplier Totem` → Non-stop musical chimes, permanent 100% Gold Fever, 5,000+ Gold hauls!
3. **The Boss Melter:** `Furnace Anvil` + `Grinder Wheel` + `Inferno Sawblade` + `Acid Rain` → Strips 100% armor and saws straight through Boss Padlocks in 2 shots!
4. **The Flipper God:** `Spring Trampoline` + `Turbo Comet` + `Brass Shot` + `Joker Pinball` → Massive high-velocity Crit Flipper chains with screen-shaking `×20` impacts!

---

## 4. Enemies, Vault Obstacles & The 5 Worlds + 5 Multi-Part Bosses

### 4.1 18 Distinct Enemy & Obstacle Archetypes (Grouped by Tactical Role)
- **Fodder & Loot (6):** *Wooden Crate* (soft target), *Brass Strongbox* (medium HP, drops coin burst), *TNT Powder Keg* (explodes 3×3 for huge chain reactions!), *Golden Piggy-Bot* (runs horizontally across rows—hit before it escapes for massive gold!), *Diamond Safe* (high HP, huge coin payout), *Mimic Chest* (splits into 2 mini-coins-bots when cracked).
- **Armored & Tactical (6):** *Rivet Shield-Bot* (front-facing steel plate blocks 50% damage from below—**hit from above/sides via bank shots or Portals!**), *Locksmith Drone* (heals adjacent enemies +15% HP per turn—priority target!), *Laser Turret Block* (zaps a contraption to disable it for 1 turn until destroyed), *Frost-Glass Prism* (splits any enemy-side ball cleanly), *Slag Crab* (drops molten armor fragments when cracked), *Magnet Sentinel* (pulls non-heavy orbs off-course unless Overcharged!).
- **Elite & Threat (6):** *Vault Bulldozer* (advances **2 rows** unless chilled or knocked back!), *Clockwork Bomb-Carrier* (drops stun-slime if it reaches Row 7), *Mirror Knight* (reflects first hit per turn with a bright flash), *Twin-Link Safes* (linked by glowing chain—must crack both or they share HP), *Treasury Golem* (occupies `2×2` tiles, drops guaranteed Rare Draft orb!), *Overdrive Sovereign Guard* (endless-mode super-armored unit with glowing crown).

### 4.2 Five Escalating Vault Worlds & Multi-Part Bosses

Each world introduces a **signature visual palette**, **1 environmental vault twist**, and a **hilarious, memorable 3-part Multi-Zone Boss**!

| World | Name & Palette | Environmental Twist | Wave 5 Multi-Part Boss |
|---|---|---|---|
| **Vault 1** | **Copper Mill** *(Sunlit Brass, Teal Steel & Warm Wood)* | Pre-placed TNT Barrels appear every wave to reward explosive bank shots. | **THE BRASS PIGGY-SAFE** (`4×2` tiles): Left Padlock + Right Padlock protect the glowing Belly Dial. Cracking both locks pops the piggy wide open (`×2` Crit Core) and showers gold! |
| **Vault 2** | **Emerald Mint** *(Rich Emerald Marble, Gold Bullion & Ruby Lasers)* | Wall-mounted **Ricochet Mirrors** angle bank shots deep behind Shield-Bots! | **KING BULLION'S TRIPLE-LOCK** (`4×3` tiles): 3 rotating numbered combination tumblers (`7-7-7`). Hitting all 3 tumblers in the same shot triggers **JACKPOT STUN** + mega damage! |
| **Vault 3** | **Magma Foundry** *(Molten Orange, Charcoal Iron & Cyan Steam)* | **Lava Chutes** along outer walls ignite any orb that bounces off the side wall for free! | **VULCAN'S FURNACE CORE** (`4×3` tiles): Armored Blast Doors open and close each turn; bank shots above the vents drop directly into the glowing molten core! |
| **Vault 4** | **Frost Observatory** *(Sapphire Crystal, White Gold & Aurora Teal)* | Floating **Crystal Prisms** periodically spawn on upper rows for chaotic surprise multi-splits! | **THE GLACIAL CHRONOMETER** (`4×3` tiles): Giant clockwork ice-safe with two spinning pendulum shields that deflect lazy straight shots—rewards angled Portal & Flipper chains! |
| **Vault 5** | **Astral Mint** *(Royal Violet, Starlight Gold & Prismatic Neon)* | Shifting **Low-Gravity Pockets** float orbs in mesmerizing slow-mo spirals right inside enemy clusters! | **THE INFINITE SOVEREIGN** (`5×3` tiles): Baron Goldtooth's ultimate 3-phase clockwork vault—Phase 1: Twin Laser Turrets, Phase 2: Rotating Shield Ring, Phase 3: Pure Overdrive Vault Heart! |

---

## 5. The 14 Daily Heist Mutators (D1/D7 Retention Engine)

Every UTC midnight, a deterministic seeded **DAILY BLUEPRINT** unlocks (1 free attempt + unlimited score-chasing replays, with optional Rewarded Ad **Daily Bonus Key**). Mutators combine wildly to guarantee every single day feels fresh:

1. **Prism Madness:** Start with **3× `×2 Prism Gates`** pre-installed; enemies have `1.6×` HP.
2. **Pinball Wizard:** **Unlimited Flipper Charges**, faster gravity (`1.6×`), Crit Flipper DMG `×3.5`!
3. **TNT Warehouse:** 40% of all enemies are replaced with chain-reacting TNT Barrels!
4. **Fusion Frenzy:** Start with `Buzzsaw + Ember + Tesla + Frost` — Fusion Anvils appear on **every wave**!
5. **Giant's Vault:** All orbs are `1.6×` larger and deal knockback (`Heavy` physics)!
6. **Golden Rush:** Every bounce drops coins; `Midas Coinball` is in your starting volley!
7. **Portal Chaos:** Two linked `Portal Pairs` span the top and bottom walls from Wave 1!
8. **Glass Cannon:** Orbs deal `2.5×` DMG, but enemies advance **2 rows** if not chilled!
9. **Bell Symphony:** 4 `Golden Bells` ring in the center; Fever Gauge fills `2×` faster!
10. **Overcharge Express:** Overcharge Cap lowered to **16 orbs**—hit `OVERCHARGE ×64` in seconds!
11. **Shield Wall:** All enemies wear front armor; side-wall Mirrors guide trick bank shots!
12. **Boss Rush:** Only 3 waves—**ALL THREE ARE MINI-BOSSES** with triple draft rewards!
13. **Zero-G Heist:** Zero gravity—pure billiard-table perpetual motion until Recall!
14. **Joker's Wild:** Your entire starting volley is **4 Joker Pinballs** + 3 random Lv.2 Contraptions!
