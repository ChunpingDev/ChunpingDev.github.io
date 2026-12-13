# 01 · CrazyGames Platform, Algorithm & Monetization Research

> **Methodology:** Clean-slate, first-principles study grounded in current CrazyGames Developer Documentation (SDK v3, Basic/Full Launch pipeline, Cover/Video specs, Technical limits) and public 2025–2026 web-portal telemetry & developer postmortems. Intentionally decoupled from prior workspace research to prevent anchoring bias.

---

## 1. The Revenue Equation on CrazyGames

On an ad-funded web gaming portal, commercial success is a **multiplicative chain**, not an additive score. A weak link anywhere collapses the entire product to near zero:

$$\text{Net Revenue} = \text{Impressions} \times \underbrace{\text{CTR}}_{\text{Gate 1}} \times \underbrace{\text{Play Conversion}}_{\text{Gate 2}} \times \underbrace{\text{Active Minutes / Session} \times \text{Sessions / User (D1–D30)}}_{\text{Gate 3 \& 4}} \times \underbrace{\text{Ad Yield / Active Min}}_{\text{Gate 5}}$$

**Strategic implication:** Most indie developers over-invest in mid-game content (minutes 20–60) while bleeding 80% of traffic at **Gate 1 (Cover/Hover Video)** and **Gate 2 (Loading/First 15 Seconds)**, or designing pacing that misses **Gate 5 (3-minute Midgame cadence + high-intent Rewarded moments)**. A breakout game engineers all five gates simultaneously from Day 1.

---

## 2. The Basic Launch → Full Launch Filter

CrazyGames enforces a strict two-stage publishing funnel where roughly **~90% of submitted indie games fail to graduate** to global monetization:

| Stage | Trigger & Duration | Ads / Monetization | Graduation Criteria |
|---|---|---|---|
| **Basic Launch (Soft Trial)** | Automatic upon QA approval. Runs **7 to 21 days** until **both** ≥7 days elapsed **and** ≥500 plays reached (hard cutoff at 21 days). One restart permitted within first 7 days after major fixes. | **Strictly disabled** (even if SDK ad calls exist, no ads serve; basic builds should ship cleanly with ads off). | Algorithmic benchmark against category peers across **4 KPIs**: CTR, Play Conversion, Average Playtime, and Day-1 Retention. |
| **Full Launch (Global Scale)** | Unlocked only after passing Basic Launch benchmarks + integrating Full CrazyGames SDK v3 + passing Full QA. | **Enabled**: Midgame video, Rewarded video, Responsive Banners. Invite-only In-Game Purchases (IGP via Xsolla) for top performers. | Ongoing algorithmic traffic allocation based on retention, playtime, CTR A/B experiments, and revenue per 1,000 plays. |

### Target Benchmarks to Clear Basic Launch Decisively

| Metric | Portal Survival Baseline | **Pinball Heist Target** | Primary Design Lever |
|---|---|---|---|
| **Thumbnail CTR** | Top 20% of category (~1.5%–3%+ depending on slot) | **Top 10% of category** | High-contrast single-focal mascot + vault explosion cover; silent 15s hover clip with chaotic chain-reaction payoff in seconds 0–4. |
| **Conversion to Gameplay** | ≥75%–80% landing-to-active-play | **≥88%** | <1.5 MB initial bundle (<1.2s load on Chromebook/4G), zero splash/login gate, live interactive arena on Frame 1. |
| **Average Session Playtime** | ≥10 minutes (portal avg across hits ~20–30 min) | **20–30 minutes** | 3-layer dopamine stack: tactile physics shots + 3-min roguelite heist runs + permanent Workshop/Fusion Codex progression. |
| **Day 1 Retention** | ~10%–15% (good benchmark) | **18%–25%** | CrazyGames Cloud Save (`SDK.data`), Daily Mutated Heist, 7-Day Safe-Cracker streak, 16-Fusion Codex silhouettes. |

---

## 3. Player Behavior & Traffic Realities (2025–2026)

1. **The "30-Minute Browser Habit":** Modern web players are NOT just 90-second micro-session visitors. Platform-wide telemetry shows average active play sessions stretching toward ~30 minutes on strong titles, with heavy weekday daytime surges (lunch/break spikes ~22% above weekends) and deep late-night sessions (~40 min) on desktops and Chromebooks.
   - **Design Consequence:** Our game must deliver **instant gratification in 10 seconds** (for quick break browsers) AND **deep build-crafting legs for 30–60+ minutes** (for hooked weekday/night players).
2. **Desktop-First High-eCPM + Mobile Reach:** Tier-1 English-speaking desktop traffic (US, UK, Canada, Australia, Western Europe) drives the highest video ad eCPMs, frequently played inside `16:9` iframes (`800×450`, `1280×720`, `1920×1080`) on laptops and Chromebooks—while mobile browsers bring massive incremental volume in portrait (`360×640`, `390×844`).
   - **Design Consequence:** Never ship a stretched phone game with dead black bars on desktop, and never ship a microscopic desktop UI on mobile. Design a **dual-native responsive layout** that feels handcrafted in both `16:9` and `9:16`.
3. **The Category Trap:** Putting a slow, text-heavy, or passive game into Action/Arcade/Casual pits it against hyper-optimized dopamine loops; putting a quiet minimalist puzzle into Puzzle caps CTR and session ceilings.
   - **Design Consequence:** Position at the sweet spot of **Arcade / Action-Strategy / Physics Roguelite**—where visual spectacle wins CTR, one-hand drag/click wins conversion, and build-crafting crushes arcade-only games on 25-minute playtime and D1 retention.
4. **Silent Auto-Play Hover Grid:** On CrazyGames browse pages, hovering a thumbnail plays a **silent 15–20 second video** immediately (no audio, no black bars, no logos, no "Play Now" text).
   - **Design Consequence:** The core gameplay mechanic MUST be **100% visually readable and thrilling with sound muted**—bright projectile multiplication, clear `×2` gates, explosive hits, shaking bosses, and physical coin showers.

---

## 4. CrazyGames SDK v3 & Monetization Physics

### Ad Format Economics & Rules

| Format | Revenue Share (Typical Casual Hit) | Official Rules & Hard Constraints | Design Implication |
|---|---|---|---|
| **Midgame (Interstitial)** | **40%–55%** | SDK enforces automatic **≥3-minute cooldown**. **Strictly forbidden** during active play or on menu/settings/shop clicks. Must pause & mute (`adStarted`) and recover cleanly on `adFinished` / `adError`. | Design natural round/heist breaks every **2.5–3.5 minutes** so every 3-min window cleanly captures 1 midgame ad right at a triumphant/climactic pause. |
| **Rewarded Video** | **35%–45%** | 100% opt-in. Highest eCPM and positive player sentiment when tied to **Loss Aversion (Revive)**, **Power Multiplication (Take All / 2× Haul)**, or **Convenience/Exclusivity**. | Build **5 irresistible, fair, non-paywall opt-in moments** woven natively into the roguelite draft, cashout, and boss-rescue beats. |
| **Display Banners** | **10%–15%** | Dedicated neutral container with **10–15px clearance** from interactive buttons. **Hide during active gameplay**, show only on Hub/Menu/Upgrade screens. | Frame a dedicated `300×250` slot inside the Desktop Workshop right panel (`320×50` safe bar on Mobile Workshop); call `clearAllBanners()` on every `gameplayStart()`. |

### Critical Technical & Compliance Guardrails

- **Bundle & Asset Limits:** Initial download ≤50 MB (elite tier: **<5 MB**; our target: **<1.5 MB**), total ≤250 MB, file count ≤1,500.
- **Lifecycle Hooks:** Call `SDK.game.gameplayStart()` on the first playable frame / wave start (drives official load-to-play metric!) and `SDK.game.gameplayStop()` on menus, drafts, pauses, and end screens.
- **Celebration Hook:** Reserve `SDK.game.happytime()` strictly for **major peaks** (Vault Boss defeated, New Secret Fusion discovered, Overdrive Depth record)—never routine wave clears.
- **Cloud Persistence:** Initialize `SDK.init()` early, use `SDK.data` (with automatic `localStorage` fallback for guests), and enable **Progress Save** in the portal submission checklist.
- **Content Rating:** Strict **PEGI-12** compliance (cartoon clockwork vaults, stylized robots/safes, zero realistic violence, zero profanity, zero third-party links/external redirects).
- **Mandatory Cover & Video Package:**
  - Static covers: `1920×1080` (16:9), `800×1200` (2:3), `800×800` (1:1) — zero borders, zero extra text/badges beyond the title, readable at 160px width.
  - Silent videos: 1080p `16:9` and 1080p `2:3`, 15–20s, ≤50 MB, zero black intros/bars/cursors.

---

## 5. Five Structural Drivers of Modern Web Breakout Hits (2024–2026)

Synthesizing why recent cross-platform physics/roguelite hits (*Balatro*, *Ball x Pit*, *Peglin*, *Ballionaire*, *Brotato*, *Tiny Rogues*) retain players for hours and explode on Shorts/TikTok/YouTube:

1. **Legible Multiplicative Math ("Number Go Up" You Can *Feel*):** Players don't love hidden DPS formulas; they love watching `1 ball → ×2 → ×2 → 16 glowing sawblades` and hearing ascending harmonic pitches as a combo counter ticks `×1 → ×4 → ×12 → ×32`.
2. **Player-Engineered Brokenness ("I Outsmarted the Game"):** The single strongest viral word-of-mouth trigger is letting players assemble synergistic contraptions that *feel* illegally overpowered—then designing the engine (like our **Overcharge Fusion Cap**) to celebrate and visually amplify that brokenness instead of crashing.
3. **Zero-Friction Tactile Control:** Drag-aim-release (or mouse-aim + click) plus single-button/tap Flipper Slam works identically on trackpads, mice, and thumbs with zero tutorial reading.
4. **Escalating Risk-Reward Cashout Decisions:** Giving players agency to **Bank safely OR Double Down** turns every 3-minute climax into a personal drama ("One more boss for ×3 gold—NO WAY I SURVIVED ON 1 PIXEL!").
5. **Short-Cycle Permanent Visibility:** Every 3 minutes, players must spend earned gold on something that **visibly changes their machine, unlocks a new contraption, or reveals a Fusion silhouette**—creating an unbroken Zeigarnik "almost unlocked" pull across sessions.
