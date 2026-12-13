# 04 · Art Direction, Procedural Audio, Juice & High-CTR Marketing Package

> **Visual Mandate:** Zero muddy dark-grey "generic indie dungeon", zero sterile 2012 "black background neon lines", and zero blurry AI-slop. ***Pinball Heist*** looks like a **tactile, sunlit Saturday-morning cartoon clockwork arcade cabinet**—chunky dark-ink outlines, warm brushed brass, jewel-toned glass prisms, expressive cartoon eyes, and readable explosive VFX that pop even at **160px thumbnail width**.

---

## 1. Visual Identity & Mascot Direction

### 1.1 Hero Mascot: **PIP THE SPARK-RACCOON**
- **Silhouette:** Mischievous cartoon bandit raccoon wearing oversized **glowing brass-and-cyan welding goggles** perched on his forehead, a tattered emerald mechanic scarf, and fingerless wrench gloves.
- **Role in Gameplay:** Sits right beside the Brass Cannon on the bottom rail!
  - **Idle:** Ears twitch, goggles glint, taps foot eagerly.
  - **Aiming:** Squints one eye and leans toward the trajectory angle!
  - **Firing / High Combo:** Grins wildly, pulls a brass lever, scarf whips back!
  - **Overcharge / Gold Fever:** Pulls goggles down over eyes as golden sparks shower around him!
  - **Danger Line Warning:** Sweats comically with wide eyes when an enemy enters Row 8!
- **Why a Mascot Matters on CrazyGames:** Thumbnails with an **expressive, high-contrast character face looking toward action/treasure** consistently crush abstract object thumbnails in CTR A/B tests!

### 1.2 Art Style Rules (100% Vector-Baked Offscreen Canvas Sprites)
1. **Thick Warm-Ink Outlines (`2.5–3.5px` `#141926`):** Guarantees every orb, bumper, enemy, and coin separates cleanly from the arena background at any resolution (`360×640` to `4K`).
2. **Hard Cel-Shading + Crisp Specular Highlight:** Every sphere/gear gets a 2-tone shaded body + bright upper-left crescent highlight—looks glossy, chunky, and physically touchable like enamel pins or toy brass!
3. **Colorblind & Small-Screen Safety:** Every Orb type, Contraption, and Enemy combines **distinct silhouette + distinct hue + iconic interior emblem** (e.g., Saw = toothed gear, Tesla = lightning bolt, Frost = hexagonal crystal, Prism = glowing horizontal diamond bar).

### 1.3 Five Vault World Color Palettes (High Contrast Verified)

| World | Arena Floor (Low-Saturation Backdrop) | Structural Trim | Accent / Glow | Enemy Palette |
|---|---|---|---|---|
| **1 · Copper Mill** | Warm Slate Teal `#1C2B36` (subtle riveted tile grid `#223442`) | Brushed Brass `#E5A93B` | Electric Gold `#FFD84D` & TNT Red `#FF4757` | Warm Wood `#B87333`, Steel `#8E9AAF`, Gold `#FFC312` |
| **2 · Emerald Mint** | Deep Velvet Emerald `#112B26` (subtle marble tile `#173832`) | Polished Gold `#F5C542` | Mint Laser `#2ED573` & Ruby `#FF3B6B` | Ivory Marble `#E8ECEF`, Bullion `#FFD32A` |
| **3 · Magma Foundry** | Volcanic Charcoal `#231A1D` (ember vents `#322226`) | Forged Iron `#7F8C8D` | Molten Orange `#FF6B2B` & Steam Cyan `#00D2D3` | Obsidian `#485460`, Magma `#FF5252` |
| **4 · Frost Observatory** | Midnight Sapphire `#141F38` (constellation lines `#1E2E52`) | White Gold `#EAEFF5` | Glacier Cyan `#48DBFB` & Aurora Mint `#1DD1A1` | Ice Crystal `#A3E4F8`, Silver `#C8D6E5` |
| **5 · Astral Mint** | Royal Indigo `#1B1438` (starlight grid `#261D4D`) | Starlight Brass `#F9CA24` | Prismatic Magenta `#FF4DC4` & Pure White `#FFFFFF` | Diamond `#DFF9FB`, Royal Gold `#F6E58D` |

> **Readability Invariant:** Arena floor luminance stays strictly in the `12%–20%` dark-mid range while active orbs, prisms, coins, and explosions live in the `65%–98%` bright high-saturation range—yielding **>7:1 foreground-to-background visual contrast** with zero eye strain!

### 1.4 Typography (Full 9-Language Latin-Extended + Cyrillic OFL Coverage!)
- **Display / Titles / Big Damage Numbers:** **Rubik Black / ExtraBold** (Google Fonts SIL OFL — chunky, joyful cartoon geometry with verified **full Latin-Extended (`es, pt, fr, de, it, pl, tr`) AND Cyrillic (`ru`) glyph coverage**, preventing ugly system-font fallback in Russian/Polish/Turkish!).
- **HUD Counters / Blueprint Stats:** **Exo 2 Bold** or **Chakra Petch Bold** (Google Fonts SIL OFL — crisp tabular numerals + full Latin-Extended & Cyrillic support so `GOLD: 14,280` and `×32` never jitter horizontally!).
- **Bundle Discipline:** Subset both fonts strictly to used Unicode ranges (`Basic Latin + Latin-1 + Latin-Ext-A + Cyrillic`) keeping total embedded font weight **<120 KB** with SIL OFL license notices preserved cleanly inside the build.

---

## 2. Procedural WebAudio & "Balatro-Grade" Kinetic Juice Spec

Zero bloated MP3 loops! The entire audio engine is **100% synthesized via Web Audio API** (<15 KB code!), dynamically adapting to combo pitch, Fever state, and Overcharge intensity:

### 2.1 Harmonic Combo Escalation (The Secret Addiction Driver)
- Every bounce within a single shot increments `comboNoteIndex` along an uplifting **D-Major Pentatonic Scale** (`D4, E4, F#4, A4, B4, D5, E5, F#5, A5, B5, D6`), subtly shifting timbre from marimba wood-click → brass chime → crystal bell as combo exceeds `10 / 25 / 50`!
- **Per-frame Audio Voice Limiter:** Hard cap of **12 simultaneous SFX voices** + `DynamicsCompressorNode` + `25ms` per-type debounce so 64-ball Overcharge cascades sound **lush, punchy, and musical**—NEVER distorted ear-shredding static!

### 2.2 Master Juice & Feedback Matrix

| Game Event | Visual Feedback | Audio Feedback (WebAudio Synth) | Timing / Micro-Feel |
|---|---|---|---|
| **Cannon Launch** | Recoil kickback (`6px`), brass muzzle ring puff, Pip pulls lever | Punchy low-mid *THOOM* (160→65Hz pitch drop) + crisp brass click | `75ms` rhythmic staccato stream |
| **Enemy Hit** | White flash (`45ms`), squash-stretch (`1.12× / 0.88×`), chunky damage pop | Crisp percussive pop scaled along combo pentatonic scale | Zero hitstop on normal hits (keeps speed crisp) |
| **×2 Prism Split** | Cyan-gold horizontal light slash + twin ring bloom | Shimmering dual-octave glass arpeggio (`+12 semitones`) | Instant, exhilarating |
| **Crit Flipper Slam** | Golden fan arc + directional spark burst + `CRIT ×2.5!` callout | Heavy mechanical pinball *CLACK!* + ringing brass bell chord | **`35ms` hitstop** + `4px` directional shake! |
| **Overcharge Trigger** | Blazing white-gold orb aura + shockwave ring + `⚡ OVERCHARGE ×8!` | Rising turbine whine + triumphant power chord swell | `25ms` hitstop + brief zoom-pulse (`1.02×`) |
| **TNT / Boss Lock Break** | Multi-ring cartoon blast cloud + debris chunks + coin fountain | Deep sub-bass boom + cascading metallic coin clinks | **`55ms` hitstop** + `8px` damped camera shake |
| **Gold Fever (100%)** | Rotating golden spotlight beams + glowing border rails | Dynamic upbeat **funky bassline + hi-hat layer** seamlessly unmutes! | Lasts `8.0s`; fades cleanly on end |
| **Boss Shatter** | Slow-mo `0.3×` for `0.5s` → massive vault door blows open → coin tsunami + `SDK.game.happytime()` | Full brass fanfare + slot-machine jackpot cascade! | Memorable climax every 3 minutes |

---

## 3. High-CTR CrazyGames Marketing Asset Package

> CrazyGames requires **3 static covers** (`1920×1080`, `800×1200`, `800×800`) and **2 silent 15–20s 1080p hover videos** (`16:9` and `2:3`). These assets determine **Gate 1 (CTR)** before a player ever loads a single byte of code.

### 3.1 Static Cover Art Direction (Variant A & Variant B for Full Launch A/B Testing)
- **Strict Compliance:** Zero borders, zero badges, zero extra text ("New", "Play", "Free")—**ONLY the game title `PINBALL HEIST`** in bold 2-line stacked enamel-gold typography with thick `#141926` outline and drop shadow!
- **Variant A ("Action Explosion" — Primary Basic Launch Cover):**
  - **Focal Point (Center-Left):** **Pip** (large, expressive grin, gleaming brass welding goggles, holding a smoking golden launcher) leaning dynamically in the foreground.
  - **Focal Action (Center-Right):** A giant cracking **Golden Bank Vault Door** exploding open with a blazing electric-gold pinball ricocheting off a glowing cyan **`×2` Prism** and a sparking **Tesla Bumper**, spraying gold coins and neon sparks right toward the viewer!
  - **Title Placement:** Bold stacked **`PINBALL` / `HEIST`** in top-left/top-center high-contrast gold & cream, occupying **~30% of cover width** so it reads effortlessly when shrunk to **160px wide**.
- **Variant B ("Character Close-Up" — A/B Test Challenger):**
  - Tight portrait of Pip grinning behind a glowing giant **Golden Overcharge Pinball** reflected in his oversized brass goggles, with a chaotic neon pinball vault bursting behind him.
- **Aspect-Ratio Framing Rules:**
  - `1920×1080` (Landscape): Full dynamic diagonal composition (Pip left, Vault & Pinball cascade right).
  - `800×1200` (Portrait 2:3): Stacked vertical—Title top, Pip + Glowing Overcharge Orb center, Exploding Vault & Flippers bottom.
  - `800×800` (Square 1:1): Tight punchy crop around Pip's face + glowing `×2` Prism & exploding coins + bold stacked title.

### 3.2 Frame-by-Frame 15-Second Silent Hover Preview Video Storyboard

*Hard rules: 1080p, 30fps, silent (no audio track), ZERO black intro frames, ZERO mouse cursor, ZERO promo overlays, starts immediately on high-contrast action!*

| Time | Visual Sequence (100% Real In-Game Capture on Seeded High-Action Profile!) | Viewer Psychology ("Why I Click!") |
|---|---|---|
| **0.0s – 0.8s** | Crisp freeze-punch of **Cover A** seamlessly shattering away like a vault door straight into a live brightly lit vault! | Instant brand continuity + zero dead black frame. |
| **0.8s – 3.5s** | **The Hook Shot:** Aim arc sweeps smoothly onto a glowing **`×2 PRISM`** → fires 5 Buzzsaw & Ember orbs → **instant split to 10 → TNT chain explosion → coins erupt!** | Viewer immediately understands the mechanic in 2.5 seconds *without sound*. |
| **3.5s – 6.5s** | **The Twist (Build the Machine!):** Fast snappy cut (`0.3s`) of dragging a **`⚡ TESLA BUMPER`** and **`🌀 PORTAL`** right into the vault with a juicy *KA-CHUNK* spark ring! | Viewer thinks: *"WAIT, you build your own pinball contraptions inside the arena?!"* |
| **6.5s – 10.5s** | **The Crit Flipper & Overcharge Payoff:** Orbs plummet toward the Brass Flippers → blinding **GOLD CRIT FLIPPER SLAM** fires 12 orbs back through the Portal + `×2` Prism → screen erupts into **`⚡ OVERCHARGE ×16!`** blazing white-gold sawblades & chain lightning! | Peak kinetic dopamine spectacle; stops scrolling cold. |
| **10.5s – 13.8s** | **Boss Vault Shatter:** Multi-part **Brass Piggy-Safe** cracks both padlocks, explodes in a slow-mo firework burst, and sprays an absurd golden coin fountain into the bag! | Unmistakable triumph + tangible reward fantasy. |
| **13.8s – 15.0s** | Clean 1-second flash of **3 glossy Fusion/Upgrade Cards** (`🌋 INFERNO SAW`) snapping into place, looping seamlessly back to the opening shot! | Promises deep roguelite upgrades & infinite replayability! |
