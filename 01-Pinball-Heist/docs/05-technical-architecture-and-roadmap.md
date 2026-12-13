# 05 · Technical Architecture, Performance Engineering & Production Roadmap

> **Engineering Mandate:** Locked **60fps even at 4× CPU throttling on a $200 Chromebook and mid-range Android**, **<1.5 MB initial bundle (<1.2s load)**, zero external runtime dependencies, deterministic replayable physics, and airtight CrazyGames SDK v3 compliance.

---

## 1. Tech Stack & Zero-Bloat Architecture

| Layer | Technology Choice | Why This Beats Heavy Engines (Unity/Phaser) on CrazyGames |
|---|---|---|
| **Rendering** | Pure **HTML5 Canvas 2D** + startup **Offscreen Sprite Atlas Baking** (`OffscreenCanvas` / cached `<canvas>`) | Zero WebGL context-loss crashes on school Chromebooks, <1.5 MB bundle vs 25–45 MB Unity WebGL, instant cold boot (<1s) → maximizes Gate 2 Conversion (>88%). |
| **Physics** | Custom **Deterministic Fixed-Timestep (`1/120s`) Swept 2D Physics** | Zero Matter.js/Box2D GC overhead; **zero tunneling** even at `1,250 u/s` Crit Flipper speeds; 100% deterministic for seeded Daily Heists and automated headless Playwright verification! |
| **Audio** | Pure **Web Audio API Procedural Synthesizer** (`src/sound.js`) | <15 KB code, dynamic combo-pitch harmonization, instant zero-latency playback, zero multi-MB MP3 download cost. |
| **Build Pipeline** | Zero-dependency **Node.js bundler** (`tools/build.cjs`) outputting single-file or tight-asset target folders (`dist/basic`, `dist/crazygames-basic`, `dist/crazygames-full`, `dist/debug`) | Reproducible byte-verified builds, strict preflight compliance gates, dead-code stripping (`/* FULL */`, `/* DEBUG */`) so Basic Launch never ships stray ad code. |
| **Persistence** | Dual-layer save wrapper (`src/save.js`) targeting `CrazyGames.SDK.data` with versioned `localStorage` fallback (`pbh.v1`) | Seamless cross-device cloud sync for logged-in CrazyGames accounts + instant offline/guest reliability. |

---

## 2. Clean Modular Source Tree (Planned for Phase 1+)

```text
Pinball-Heist/
├── src/
│   ├── index.html          # Lightweight shell + responsive 16:9 / 9:16 layout
│   ├── style.css           # Crisp UI styles (CSS containment, zero layout thrash)
│   ├── rng.js              # Seedable Mulberry32 PRNG (deterministic Daily & QA replays)
│   ├── config.js           # All Orb, Fusion, Contraption, Enemy, World & Balance tables
│   ├── physics.js          # Fixed 1/120s swept circle-vs-circle / circle-vs-AABB / segment solver
│   ├── combat.js           # Damage, Overcharge cap, Status effects (Burn/Chill/Acid), Fusions
│   ├── heist.js            # Wave generator, Boss state machines, Draft logic, Overdrive gamble
│   ├── meta.js             # Workshop upgrades, Codex tracking, Daily Mutators, 7-Day Streak
│   ├── save.js             # Versioned save migration + CrazyGames SDK.data sync
│   ├── sdk.js              # CrazyGames SDK v3 bridge (init, ad, banner, gameplayStart/Stop, happytime)
│   ├── atlas.js            # Startup procedural vector sprite baking (zero per-frame shadowBlur!)
│   ├── vfx.js              # Fixed Float32Array pooled particles, floating text & lightning arcs
│   ├── render.js           # 60fps Canvas2D renderer + Pip mascot animation + dual-wing HUD sync
│   ├── sound.js            # Procedural WebAudio engine + 12-voice limiter + adaptive Fever beat
│   ├── input.js            # Unified mouse/touch/keyboard aim, 48px mobile offset, Flipper Slam
│   ├── i18n/               # 9 localized language packs (en, es, pt, fr, de, it, pl, tr, ru)
│   └── main.js             # Fixed-timestep loop, DPR clamping, visibility/ad pause orchestration
├── test/                   # Node unit & determinism tests (physics, fusions, economy, SDK mocks)
├── tools/                  # build.cjs, preflight.cjs, perf-soak.cjs, covers.cjs, preview.cjs
└── docs/ & research/       # Complete design & research documentation (created now!)
```

---

## 3. Critical Engineering Invariants (Preventing All Common Web Pitfalls)

### 3.1 Fixed-Timestep Swept Collision & Anti-Tunneling
- Physics advances strictly in **`dt = 1/120` sec** slices (with `maxSubSteps = 4` per animation frame and `maxFrameDelta = 50ms` to survive background tab switches cleanly).
- Fast orbs (`v ≤ 1,250 u/s`) move at most `10.4` units per substep (< `0.55×` orb radius) and use **continuous swept intersection tests** against Flipper blades, Prism bars, and Walls → **mathematically impossible to tunnel through flippers or walls!**
- **Anti-Stall Guarantee:**
  1. Post-wall bounce clamps `|vy| ≥ 0.14 × speed` (zero infinite horizontal bouncing).
  2. Each Contraption tracks a per-orb `0.25s` cooldown (prevents single-frame ping-pong lock).
  3. At `shotTime > 5.0s`, smooth **Auto-Turbo** ramps simulation rate `1.0× → 2.5× → 4.0×` (by running extra physics substeps without dropping render smoothness!).
  4. Hard `12.0s` max orb flight time gently magnet-recalls any straggler straight into the cannon.

### 3.2 Zero-GC 60fps Rendering Budget (4× CPU Safe!)
- **Hard Entity Cap + Overcharge Fusion:** Max `64` physical orbs on desktop (`48` on mobile touch devices). Excess spawns merge into `overchargeLevel` (`×2 / ×4 / ×8...`) on existing orbs!
- **Pre-Baked Sprite Atlas (`atlas.js`):** All orbs, gears, glow halos, Pip expressions, enemies, and contraptions are drawn ONCE at startup to offscreen canvases. During gameplay, `render.js` performs pure `drawImage()` blits—**ZERO runtime `ctx.shadowBlur`, ZERO runtime SVG parsing, ZERO `createRadialGradient()` inside loops!**
- **Zero-Allocation Particle & Text Pools (`vfx.js`):** Pre-allocated flat `Float32Array` ring buffers (`256` particles, `64` damage numbers, `32` lightning bolts, `80` physical coins) → **flat heap memory across 300+ waves with zero GC stutter!**
- **DOM Hygiene:** Active gameplay renders 100% on Canvas (including damage numbers and Fever bars); side-wing DOM stats update **only when values change** (`dirty`-flagged) using `contain: layout style paint`!

### 3.3 CrazyGames SDK v3 Integration & Save Merge Contract
- **Startup Sequence:**
  1. Render minimal inline progress bar → call `await CrazyGames.SDK.init()` (with `2,500ms` timeout guard so local/offline never hangs).
  2. Read initial `SDK.game.settings.muteAudio` AND register `SDK.game.addSettingsChangeListener()` so CrazyGames' platform header mute toggle silences/unmutes audio live!
  3. Query `SDK.user.getUser()` (automatic login profile — displays username & avatar badge cleanly inside Pip's Workshop & Heist Receipt; graceful guest fallback) and attach `SDK.user.addAuthListener()` to re-sync cloud data if the user logs in mid-session. Only invoke `SDK.user.showAuthPrompt()` if a guest explicitly taps the optional *"Sync Cloud Save"* icon—never forced!
  4. Load `pbh.v1` from `SDK.data.getItem('pbh.v1')` and `localStorage`, applying **Deterministic Monotonic Merge**:
     - `version`: schema integer (`1`), corrupted JSON safely resets only invalid fields without crashing.
     - `highestVaultUnlocked`, `upgrades[k]`, `dailyBest[date]`, `maxOverdriveDepth`: `Math.max(cloud, local)`.
     - `codexFusions[]`, `unlockedBlueprints[]`, `unlockedSkins[]`: set union (`cloud ∪ local`).
     - `gold`, `streakDay`, `lastClaimUtc`: taken from whichever payload has the newer `updatedAt` timestamp (with tie-breaking favoring higher `gold`).
  5. Bake offscreen sprite atlas (~40ms) → immediately render live Wave 1 vault → call `SDK.game.gameplayStart()`.
- **Lifecycle & Compliance Discipline:**
  - `gameplayStart()`: First interactive vault frame, starting any wave, resuming from pause/ad/draft.
  - `gameplayStop()`: Opening Draft overlay, Workshop Hub, Pause drawer, Codex, Settings, Post-Heist Receipt, or during any ad.
  - `happytime()`: Strictly on **Boss Vault Shatter**, **First-Time Fusion Discovery**, and **New Overdrive Depth Record**.
  - Audio auto-mutes on `adStarted`, `document.visibilitychange` (hidden), and `SDK.game.settings.muteAudio` updates—and cleanly resumes `AudioContext` on the next user gesture on iOS Safari / Chrome!
  - `Escape` key is **strictly untouched** (reserved for CrazyGames fullscreen exit).
  - **Zero-URL Clipboard Receipt:** "Copy Heist Receipt" copies plain text stats only (zero external links) and gracefully opens a selectable copy box if iframe clipboard API is restricted.

---

## 4. Automated Quality & Performance Verification Gates (Built In From Phase 1)

Before ANY CrazyGames submission, automated Node + Playwright verification scripts must pass 100%:

| Gate | Automated Verification Method | Pass Threshold |
|---|---|---|
| **G1 · Determinism & Rules** | `node --test`: physics invariants, zero tunneling at `1,250 u/s`, all 16 Fusion recipes, anti-stall guarantee, economy math, save migration. | `100% pass`, `0` skipped |
| **G2 · 4× CPU Performance Gate** | Headless Chrome with **`4× CPU slowdown`** firing a 64-orb Overcharge + Boss explosion + Audio mix at `800×450` and `1280×720`. | **Sustained ≥58 fps**, p95 frame time **≤18 ms**, heap drift **<1 MB** over 100 waves |
| **G3 · Multi-Viewport Layout** | Automated visual capture & overlap check at `800×450`, `1280×720`, `1920×1080`, `390×844`, `360×640` across all 9 languages. | `0` clipped text, `0` overlapping hitboxes, contrast **≥4.5:1** |
| **G4 · Preflight & SDK Compliance** | Inspect `dist/crazygames-basic` & `dist/crazygames-full`: bundle `<1.5 MB`, zero external non-SDK URLs, zero ad calls in Basic build, simulated `adStarted`/`adFinished`/`adError`/adblock recovery, Banner cleared on `gameplayStart()`. | `0` violations |
| **G5 · CTR Asset Verification** | Verify all 3 covers (`1920×1080`, `800×1200`, `800×800`) at **160px thumbnail proof sheet** + both silent 1080p 15s MP4 previews (frame count, zero black frames, ≤50 MB). | Visual sign-off + automated check pass |

---

## 5. Phased Production Roadmap (Two-Tier Launch Strategy — Fast Path to Real CrazyGames Data!)

> **Anti-Over-Scope Rule:** Ship **Tier 1 (Basic Launch MVP)** to CrazyGames as soon as Phases 1–6 pass all 5 automated gates. Tier 1 already delivers **3 complete Worlds + 3 Multi-Part Bosses + Infinite Overdrive + 8 Orbs + 10 Fusions + 8 Contraptions + 10 Enemies + Full Workshop + 7 Daily Mutators + 7-Day Streak** (~24 min campaign + 60–90+ min replay legs in English, i18n-ready). Once Basic Launch clears platform KPIs, ship **Tier 2 (Full Launch Expansion)** with `--ads=on`, Worlds 4–5, remaining Orbs/Fusions/Contraptions/Enemies, 8 extra languages, and Cover A/B CTR testing!

| Phase | Milestone Goal | Key Deliverables | Exit Criterion (Go / No-Go) |
|---|---|---|---|
| **Phase 1** | **Greybox Kinetic Core (Fun Proof)** | `physics.js` (`1/120s` swept + Magnetic Catch + One-Way Launch + Auto-Hop), `input.js` (Forgiving Dry-Flip), `render.js`, Brass Cannon + `×2 Prism` + `Tesla Bumper` + `Crit Flipper` + TNT crates + Overcharge cap. | **"Is firing 1 shot and landing a Crit Flipper slam insanely addictive *without* graphics?"** Playtest passes + locked 60fps at 4× CPU. |
| **Phase 2** | **Tier-1 Roguelite Loop & Content** | Tier-1 Pool: 8 Orbs, **10 Fusions** + Smart Synergy Draft (`99.2%` access), 8 Contraptions (Lv.1–3), 10 Enemies, **3 Worlds + 3 Multi-Part Bosses**, Overdrive Double-Down gamble. | Complete 24-minute zero-ad progression verified (`V1→V3 = Runs 1/2/8`) with zero stalls and crisp boss pacing. |
| **Phase 3** | **Workshop Meta & Retention Engine** | Pip's Forge Workshop (Cannon visual evolutions, Blueprint unlocks, 10-slot Fusion Codex, 4 Skins), 7 Daily Mutators, 7-Day Streak, `pbh.v1` Monotonic Cloud Save. | Full 30-minute progression feel validated; Run 1 → Workshop → Run 2 loop feels irresistible. |
| **Phase 4** | **Art Polish, Pip Mascot & WebAudio Juice** | Pre-baked Cartoon Brass Sprite Atlas, animated Pip reactions, 3 World palettes, Rubik/Exo2 OFL subset fonts, full pentatonic WebAudio synth + Gold Fever beat + i18n-ready `en.js`. | Passes multi-viewport visual & contrast audit across desktop `16:9` and mobile `9:16`. |
| **Phase 5** | **CrazyGames SDK v3 & Dual Packaging** | `SDK.init`/`data`/`user`/`game` (`muteAudio` listener!) + `crazygames-basic` (`--ads=off`) & `crazygames-full` (`--ads=on` pre-wired & mock-tested), full 4× CPU soak test. | All 5 automated verification gates pass `100%`. |
| **Phase 6** | **CTR Assets & Basic Launch Upload** | Covers A & B (`1920×1080`, `800×1200`, `800×800`), 15s silent 1080p hover videos (`16:9` & `2:3`), store copy & **Tier-1 Basic Launch submission**! | Live on CrazyGames Basic Launch → monitor 7-day CTR / Conversion / Playtime / D1 → unlock **Tier-2 Full Launch Expansion** (Worlds 4–5, remaining Fusions/Contraptions, 8 extra languages, `--ads=on`, Cover A/B)! |
