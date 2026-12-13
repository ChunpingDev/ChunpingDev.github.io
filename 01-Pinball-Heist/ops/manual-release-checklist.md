# Pinball Heist — Manual Release Checklist (QA-15)

**Status:** `OPEN` (All items below require human execution on the CrazyGames Developer Portal and physical iOS/Android devices before release. Do not mark any item `PASS` until verified by a tester.)

---

## 1. CrazyGames Developer Portal QA Tool (`dist/crazygames-basic/index.html`)

- **Artifact to upload:** `dist/crazygames-basic/index.html` (zipped as `index.html` if required by the portal uploader).
- **Tool:** CrazyGames Developer Portal → QA Tool / SDK Inspector.

| Step | What to Click / Press | What a Pass Looks Like | What to Record if It Fails |
|---|---|---|---|
| **1.1 SDK Handshake** | Open the uploaded build in the CrazyGames QA Tool and wait for the game to load to Wave 1 (`AIMING`). | SDK Inspector logs `CrazyGames.SDK.init()` resolving without timeout; user badge (if signed in) or guest state loads cleanly with zero console errors. | Console error text, SDK Inspector log, and browser/OS version. |
| **1.2 `gameplayStart` / `gameplayStop` Events** | 1. Let Wave 1 load (`AIMING`).<br>2. Click **PAUSE** (or press `P`) to open Settings.<br>3. Click **RESUME**.<br>4. Click **FORGE** to open the Workshop, then **RESUME HEIST** (or **DEPLOY HEIST**). | `gameplayStart` fires on entering active play (`AIMING`/`IN_FLIGHT`) and on Resume/Deploy; `gameplayStop` fires immediately when opening Settings, Workshop, Draft, or Dilemma overlays. | Exact sequence of actions and missing/duplicate event name in SDK Inspector. |
| **1.3 Platform Mute Toggle** | Fire a volley so bounce/SFX audio is playing, then toggle the CrazyGames portal header **Mute** button ON and back OFF. | Game SFX and music immediately silence when portal mute is ON and resume cleanly when toggled OFF; `settings.muteAudio` listener updates without page reload. | Whether SFX, music, or both failed to mute/unmute, plus SDK Inspector `settings` payload. |
| **1.4 `Escape` Fullscreen Behavior** | Enter fullscreen using the CrazyGames portal button, then press `Escape` during `AIMING` and again during `IN_FLIGHT`. | Browser/portal exits fullscreen cleanly; the game does **not** open Settings, fire orbs, or change mode when `Escape` is pressed. | Current `state.mode` before/after `Escape` and any unintended overlay or shot. |
| **1.5 Cloud Save Across Reload** | Open **FORGE**, buy a Workshop upgrade or earn gold in Wave 1, close/reload the portal tab, and reopen the game. | Gold, Workshop upgrade level, and `highestVaultUnlocked` persist across the reload via `CrazyGames.SDK.data`. | Gold/upgrade values before reload vs. after reload and any `SDK.data` error in console. |

---

## 2. Physical Mobile Devices (iOS Safari & Android Chrome — Portrait & Landscape)

- **URL / File:** Hosted `dist/crazygames-basic/index.html` (or CrazyGames QA preview link) opened on a real **iPhone (iOS Safari)** and a real **Android phone (Android Chrome)**.
- **Test both orientations:** Portrait (`~390×844` / `9:16`) and Landscape.

| Step | What to Do / Tap | What a Pass Looks Like | What to Record if It Fails |
|---|---|---|---|
| **2.1 First-Tap Audio Unlock** | Load the game (browser audio starts suspended), then tap once on the arena or **SFX** button. | Procedural WebAudio SFX (cannon/bounce/UI click) starts cleanly on the first tap with no distortion or stuck silence. | Device model, OS/browser version, and whether audio stayed silent after tapping. |
| **2.2 Touch Aim (48 px Offset)** | Touch and drag near the lower arena to aim, then release above the cannon rail to fire; repeat and drag *below* the cannon rail before releasing. | Aim line appears visibly above your thumb (48 px vertical offset) so your finger never hides the cannon or aim target; dragging below the cannon rail cancels the aim without firing. | Screenshot/video of thumb position vs. aim line, and whether cancel-drag misfired. |
| **2.3 Flipper Tap Responsiveness** | While orbs are falling in `IN_FLIGHT`, tap anywhere on the canvas to slam the flippers. | Flippers snap immediately with crisp hit-feedback (`GOOD FLIP` / `GOLD CRIT`) and zero noticeable input lag. | Approximate delay or missed taps, plus device model. |
| **2.4 No Page Scroll or Zoom** | Rapidly drag to aim, tap flippers repeatedly, and double-tap near the canvas edges. | The browser page never scrolls, rubber-bands, or pinch/double-tap zooms while interacting with the canvas. | Gesture that triggered scroll/zoom and OS/browser version. |
| **2.5 Real-Size Layout (Portrait & Landscape)** | Inspect the main play screen, **HEIST DRAFT**, and **FORGE** Workshop in both portrait and landscape. | 4:5 arena is never stretched; portrait status deck (`VAULT`, `FLIPS`, contraptions, `FUSIONS`) and bottom bar fit with no clipped buttons or overlapping text. | Device resolution, orientation, and screenshot of any clipped or overlapping UI. |
| **2.6 App-Switch Resume** | Mid-volley (`IN_FLIGHT`) or in `AIMING`, switch to another app (or lock screen) for 10 seconds, then return to the browser tab. | Game resumes cleanly without frozen physics, runaway delta spikes, or broken audio. | State before switching vs. after returning (frozen canvas, audio lost, etc.). |

---

## 3. CrazyGames Test-Ad Mode (`dist/crazygames-full/index.html`)

- **Artifact to upload:** `dist/crazygames-full/index.html` with CrazyGames **Test Ad Mode** enabled in the Developer Portal.

| Step | Placement / Scenario | What to Click / Trigger | What a Pass Looks Like | What to Record if It Fails |
|---|---|---|---|---|
| **3.1 Greedy Draft (Rewarded)** | Wave 1–4 `HEIST DRAFT` | Click **GREEDY DRAFT (AD)** → complete the test ad. Repeat and trigger **Ad Error** in test-ad controls. | On `adFinished`: all 3 draft cards are granted (queued contraptions install sequentially) and mode advances cleanly. On `adError`: **no** extra cards are granted, unavailable toast appears once, and `DRAFT` remains intact. | Which outcome (`adFinished`/`adError`), cards granted, and current mode. |
| **3.2 Black Market Reroll (Rewarded)** | `HEIST DRAFT` | Click **REROLL (AD)** → complete the test ad; repeat with **Ad Error**. | On `adFinished`: 3 fresh deduplicated draft cards appear. On `adError`: original 3 cards remain unchanged and toast appears once. | Whether cards changed on error or failed to reroll on completion. |
| **3.3 Vault Shield Revive (Rewarded)** | Breach Dilemma (`ENEMY BREACH!`) | Let an enemy breach Row 8 to open the breach screen, click **REVIVE SHIELD (AD)** → complete test ad; repeat with **Ad Error**. | On `adFinished`: breaching/front-row threats are cleared/pushed back safely and play resumes (`AIMING`) with enemies present. On `adError`: revive is **not** granted and breach screen stays open. | Mode/enemy state after `adFinished` vs. `adError`. |
| **3.4 2× Haul (Rewarded)** | Boss Clear Dilemma (`VAULT CRACKED!`) | Defeat Wave 5 Boss, click **2× HAUL (AD)** → complete test ad; repeat with **Ad Error**. | On `adFinished`: displayed heist haul doubles once and is banked. On `adError`: gold stays at 1× and no bonus is granted. | Gold before/after `adFinished` and `adError`. |
| **3.5 Overclock Airdrop (Rewarded)** | Workshop (`FORGE`) | Open **FORGE**, click **OVERCLOCK AIRDROP (AD)** → complete test ad; repeat with **Ad Error**. | On `adFinished`: `airdropReady` activates for the next heist. On `adError`: airdrop is **not** activated and toast appears once. | Airdrop state after `adFinished` vs. `adError`. |
| **3.6 Midgame Ads & 3-Min Cooldown** | Bank / Retry / Double Down | Trigger **Bank & Workshop**, **Retry Heist**, and **Double Down** back-to-back within 3 minutes, then again after >3 minutes. | Midgame ads are requested **only** at Bank / Retry / Double Down (never mid-shot), and a second request within 180 seconds is skipped by cooldown. | Exact trigger where an unexpected midgame ad appeared or cooldown was ignored. |
| **3.7 Audio Mute & Input Lock During Ads** | Any active Rewarded/Midgame ad | While the test ad overlay is showing, listen for game audio and press `P`, `Space`, `Enter`, or click the canvas. | Game audio mutes when `adStarted` fires and restores on `adFinished`/`adError`; pressing `P`/`Space`/`Enter` or clicking does nothing and mode (`DRAFT`/`DILEMMA`/`WORKSHOP`) is preserved. | Any audio leak or mode corruption after closing the ad. |
| **3.8 Workshop Banner & Cleanup** | Workshop → Deploy Heist | Open **FORGE** (Workshop), observe banner area, then click **DEPLOY HEIST**. | Banner is requested inside Workshop (`#banner-desktop` or `#banner-mobile`) and `clearAllBanners()` runs immediately when gameplay starts so zero banners remain on the arena. | Screenshot of any leftover banner during gameplay. |
| **3.9 Ad-Blocker Graceful Fallback** | Browser with AdBlock enabled | Enable an ad blocker, reload `dist/crazygames-full/index.html`, and open Draft, Dilemma, and Workshop. | `hasAdblock()` is detected, ad buttons/containers are hidden cleanly, and the full core game plays with zero errors or softlocks. | Any visible broken ad button or console error. |
