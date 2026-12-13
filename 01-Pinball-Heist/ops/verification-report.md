# Pinball Heist — Pass-4 Final Verification & Release Report

## 1. Build Targets & SHA-256 Checksums

| Target | Size | External URLs | Ad Code | SHA-256 |
|---|---|---|---|---|
| `Pinball-Heist.html` (synced offline) | `399.4 KB` (`409,022 B`) | `0` | Stripped | `45EAFBF11C4166C1769A47FDFB9DFC510A00292BF6D426CD3F335FAF298D9B7F` |
| `dist/basic/index.html` | `399.4 KB` (`409,022 B`) | `0` | Stripped | `45EAFBF11C4166C1769A47FDFB9DFC510A00292BF6D426CD3F335FAF298D9B7F` |
| `dist/crazygames-basic/index.html` | `399.5 KB` (`409,093 B`) | `1` (CrazyGames SDK v3) | Stripped | `6354D9C0A52387C344F486E750F76479C00B4C4DC7C3CA1C0659F330FD01871C` |
| `dist/crazygames-full/index.html` | `407.4 KB` (`417,129 B`) | `1` (CrazyGames SDK v3) | Active | `A34C6CC3C3093C9C452EF0BE772DF4B93A7EB1F027E729B679C6AACDCAA2AAC0` |

## 2. Automated Gate Results (Pass-4 + R3 Polish)

- **Unit & Determinism Tests (`npm test` / `node --test test/*.test.mjs`):** `28/28` passed, `0` failed, `0` skipped (`3086.50 ms`).
- **Preflight (`npm run preflight` / `node tools/preflight.cjs`):** `PASS` across `basic` (`399.4 KB, urls=0`), `crazygames-basic` (`399.5 KB, urls=1`), and `crazygames-full` (`407.4 KB, urls=1`).
- **Browser Verification (`npm run verify` / `node tools/verify-browser.cjs`):** `PASS` across `800x450`, `1280x720`, `1920x1080`, `390x844`, and `360x640` (`0` console/page errors, `0` external requests, `1:1` canvas aspect ratio `0.80`, `>= 4.5:1` WCAG button contrast, `0` overlaps/clipping, `Pause -> Workshop -> Resume` softlock regression passed, `VAULT MAP` Boss sync verified, `P0-3` state-machine matrix passed, `P1-8` portrait layout gaps within threshold).
- **4x CPU Performance Soak (`npm run perf` / `node tools/perf-soak.cjs`, 600 sampled frames after 60-frame warmup per viewport, gates `>= 58 fps` and `p95 <= 18 ms`, 5 consecutive runs):**

| Run | 800×450 FPS | 800×450 min / median / p95 / >25ms | 1280×720 FPS | 1280×720 min / median / p95 / >25ms | 100-Wave Heap Drift | Gate |
|---|---|---|---|---|---|---|
| Run 1 | `59.8` | `15.30 / 16.70 / 16.90 ms / 2` | `58.5` | `15.60 / 16.70 / 16.90 ms / 6` | `0.15 MB` | `PASS` |
| Run 2 | `59.9` | `15.30 / 16.70 / 16.90 ms / 1` | `58.6` | `13.80 / 16.70 / 16.90 ms / 11` | `-0.49 MB` | `PASS` |
| Run 3 | `59.6` | `13.00 / 16.70 / 17.00 ms / 3` | `59.4` | `14.30 / 16.70 / 17.00 ms / 4` | `0.13 MB` | `PASS` |
| Run 4 | `60.0` | `13.30 / 16.70 / 17.10 ms / 0` | `59.7` | `15.00 / 16.70 / 17.00 ms / 3` | `0.15 MB` | `PASS` |
| Run 5 | `59.3` | `12.80 / 16.70 / 16.80 ms / 5` | `58.9` | `14.00 / 16.70 / 17.10 ms / 8` | `0.23 MB` | `PASS` |

### R3-1 Before / After Performance Comparison (`1280×720`, 4× CPU Throttle)

- **Before R3-1:** `58.2–58.8 fps`, `p95 17.20–17.40 ms`, `11–24` frames `>25ms` (including a `57.7 fps` failure on Run 4 of the earlier 5-run test).
- **Optimizations applied:**
  1. Offscreen cached static arena floor, tile grid, and build zone (`src/render.js`).
  2. Offscreen cached top header bar and `×N` overcharge badges (`src/render.js`), plus batched dashed danger line.
  3. Offscreen cached text sprites with single-entry LRU eviction for VFX damage numbers and callouts (`src/vfx.js`).
  4. Replaced blurred `box-shadow: 0 10px 28px` on `#game-canvas` with crisp `0 6px 0 var(--ink)` and `will-change: transform` (`src/style.css`).
  5. Throttled non-structural `syncHud()` DOM text updates to 15 Hz during `IN_FLIGHT` (`src/main.js`).
- **After R3-1:** All 5 consecutive runs pass the `58 fps / 18 ms` gate (`58.5–59.7 fps`, `p95 16.80–17.10 ms`, `3–11` frames `>25ms`). The `p95 <= 17.5 ms` stretch target is met on all 5 runs; the `>= 59.5 fps` and `0 frames > 25ms` stretch targets are not consistently met under 4× CPU throttle due to remaining Chromium software Skia compositing of the `600×750` canvas + 64-orb `1/120s` physics substeps.

## 3. Balance & Economy Simulation (`npm run balance`)

`node tools/balance-sim.cjs` (`25 runs/cell`, `25 progression campaigns`) — **`ALL P0-4 BALANCE & ECONOMY TARGETS PASSED!`**

### Zero-Upgrade Matrix

| Bot | Vault | Clear Rate | Shots / Wave | Boss Shots | Avg Gold |
|---|---|---|---|---|---|
| `no-flip` | Vault 1 | `76%` (`19/25`) | `[2.2, 3.6, 4.2, 3.3, 4]` | `3.53` | `571 G` |
| `no-flip` | Vault 2 | `4%` (`1/25`) | `[6.6, 6.8, 6.1, 5.2, 7.5]` | `6` | `533 G` |
| `no-flip` | Vault 3 | `0%` (`0/25`) | `[6.9, 7, 0, 0, 0]` | `0` | `481 G` |
| `normal-2flip` | Vault 1 | `100%` (`25/25`) | `[1.5, 2.8, 3, 2.5, 3.3]` | `3.32` | `606 G` |
| `normal-2flip` | Vault 2 | `44%` (`11/25`) | `[5.4, 5.1, 5.5, 5.2, 5.2]` | `4.64` | `1054 G` |
| `normal-2flip` | Vault 3 | `0%` (`0/25`) | `[6.8, 6.4, 7, 0, 0]` | `0` | `776 G` |
| `crit-fever-spam` | Vault 1 | `100%` (`25/25`) | `[1.4, 2, 2.1, 1.8, 2.2]` | `2.24` | `599 G` |
| `crit-fever-spam` | Vault 2 | `96%` (`24/25`) | `[3.6, 3.5, 4.1, 3.8, 3.1]` | `3.13` | `1506 G` |
| `crit-fever-spam` | Vault 3 | `0%` (`0/25`) | `[4.9, 5.8, 6.5, 4, 7]` | `7` | `1619 G` |

### Multi-Run Economy Progression

| Bot | First Clear (V1 / V2 / V3) | Dead Runs | Max Buy / Run | Avg Gold (V1 / V2 / V3) |
|---|---|---|---|---|
| `no-flip` | `1.2 / 4.27 / 12.8` (`med=12`, `33%` cleared) | `3 (2%)` | `8` | `567 / 1066 / 1212` |
| `normal-2flip` | `1.08 / 2.84 / 6.6` (`med=7`, `100%` cleared) | `0 (0%)` | `9` | `615 / 1305 / 2943` |
| `crit-fever-spam` | `1 / 2.13 / 4` (`med=4`, `100%` cleared) | `0 (0%)` | `10` | `688 / 1553 / 4224` |

## 4. Regression Tests Added (Pass-4 & R3)

- `P0-1` (`test/physics.test.mjs`): Vault 3 `lava_chutes` ignites orbs hitting side walls at `y in [160, 560]`; Vault 2 `wall_mirrors` changes `vy` per spec and matches aim preview within `2 deg`.
- `P0-2` (`test/save-sdk.test.mjs`): Buying contraption blueprint stores `con:` key, deducts gold, and enters Wave-1 draft Slot 2; `sanitizeMeta` migrates legacy `contraption:` blueprint keys to `con:`.
- `P0-3` (`tools/verify-browser.cjs`): State-machine transition matrix across `DRAFT`, `DILEMMA`, `WORKSHOP`, `PAUSED`, `PLACING` with disabled overlay trigger checks and `0`-enemy `AIMING` guard.
- `P0-4` (`tools/balance-sim.cjs`): Zero-upgrade and progression campaigns across all 3 bots (`no-flip`, `normal-2flip`, `crit-fever-spam`).
- `P0-5` (`test/combat-heist.test.mjs`): Unkillable boss in every Vault marches and causes a breach within bounded turns.
- `P1-1` (`test/save-sdk.test.mjs`): Clearing Vault 3 persists `clearedVaults` monotonically and unlocks `welder_pip`.
- `P1-2` (`test/combat-heist.test.mjs`): Daily mutators `giants_vault` knockback and `prism_madness` boss HP behave as specified.
- `P1-3` (`test/combat-heist.test.mjs`): Knockback (`anvil`, `glacier_monolith`, `singularity_hammer`) and piggy move stay grid-synced and refuse occupied cells.
- `P1-4` (`test/combat-heist.test.mjs`): Greedy Draft queues multiple new contraptions instead of overwriting `pendingContraption`.
- `P1-5` (`test/combat-heist.test.mjs` & `tools/verify-browser.cjs`): Fusion tracker using unlocked pools hides unreachable recipes like Turbo Comet.
- `P1-6` (`test/save-sdk.test.mjs`): Touch `pointercancel` cancels aiming without firing and cancels contraption drag.
- `P1-7` (`test/save-sdk.test.mjs`): Rewarded-ad unavailable toast is triggered once via SDK hook, never duplicated in click handlers.
- `QA-16` (`test/combat-heist.test.mjs`): `getBossTurnsToBreach` returns `null` on non-boss waves and decrements accurately each turn until breach across Vaults 1–3.
- `R2-4` (`test/save-sdk.test.mjs`): Pressing `P` / `Space` / `Enter` or pointer during an ad (`adFinished` and `adError`) never corrupts `DRAFT`, `DILEMMA`, or `WORKSHOP` mode; `closeSettings` is guarded by Settings overlay visibility.

## 5. Marketing & CTR Assets (Pass-4 + R3-2)

- **Static Covers (`art/`):** Distinct full-bleed Variant A ("Vault Breach Action") & Variant B ("Pinball Chaos / Boss Smash") in `1920x1080`, `800x1200`, and `800x800` (`.svg` + `.png`, zero extra text beyond `PINBALL HEIST`, `>= 6%` safe margins), plus `art/proof-160.png`.
- **Silent 1080p Preview Videos (`video/`):**
  - `video/preview-wide.mp4`: `1920x1080`, `450 frames @ 30fps`, `20.82 MB` (`21,829,447 B`), silent. Captured at `1040×585 @ 2x` so the arena dominates vertically and horizontally.
  - `video/preview-tall.mp4`: `1080x1620` (2:3 true mobile portrait layout), `450 frames @ 30fps`, `19.64 MB` (`20,589,827 B`), silent.
  - **What is staged vs. real in `tools/preview.cjs`:** Setup parameters (Vault 1, fixed RNG seeds `20261213` / `90210`, starting/Wave-5 volley, 4 Wave-5 contraptions, Workshop upgrade levels, `4×` Turbo flag, scripted aim angles, and flipper press timing when orbs enter `y in [595, 670]`) are scripted. All physics, orb splitting, Overcharge merges, Fever meter accumulation, flipper crits, boss lock/core damage, and boss destruction (`13.20 s` / frame `396` in both videos; `maxEmptyStreak = 8 frames / 0.27 s`) are produced by the real simulation with zero direct mid-shot writes to orb/enemy/fever/overcharge state or manual VFX calls.
- **Inspected Keyframes (`.work/video-check/`, both `wide` and `tall`):**
  - `0.0 s`: Full-bleed `PINBALL HEIST` Cover A splash screen.
  - `2.5 s`: Wave 1/5 `HEIST DRAFT` 3-card modal (`Ember Core`, highlighted `×2 Prism Gate`, `Buzzsaw Orb`) + `SKIP`.
  - `5.5 s`: Wave 2/5 live multiball in real `GOLD FEVER!` (`144` Gold, `×20` Combo, full Fever bar, `GOLD CRIT ×1.6!` popups).
  - `8.5 s`: Wave 5/5 Brass Piggy-Safe Boss start (`832` core + two `416` locks, `BOSS ADVANCES · BREACH IN 7 TURNS` banner, 4 contraptions, volley launching).
  - `11.0 s`: Mid-boss action (core and right lock shattered, left lock at `249` HP, `+1 FLIP CHARGE!`, `GOLD FEVER!`, `GOLD CRIT` popups).
  - `12.5 s`: Late-boss action (left lock at `80` HP, `×69` Combo, `GOOD FLIP ×1.2!`; boss shatters at `13.20 s`).
  - `13.5 s`: End-card Cover A cut (triggered at `13.47 s`, `0.27 s` after boss destruction).
  - `14.5 s`: End-card hold.

## 6. Remaining Manual Release Checks (`OPEN`)

See [`ops/manual-release-checklist.md`](manual-release-checklist.md) for step-by-step non-engineer instructions covering:
1. CrazyGames Developer Portal QA tool with `dist/crazygames-basic/index.html`.
2. Physical iOS Safari & Android Chrome testing (portrait & landscape).
3. `dist/crazygames-full/index.html` in CrazyGames test-ad mode (all 5 rewarded placements, midgame cooldown, audio mute/input lock, Workshop banner cleanup, and AdBlock fallback).
