---
name: pinball-heist-craft
description: "Master anti-AI-slop and anti-robotic craft orchestrator for Pinball Heist. Load before ANY UI, Canvas art, WebAudio music/SFX, animation/juice, or copywriting implementation in Phases 1–6 to route to the vendored GitHub craft skills and enforce hard aesthetic, audio, kinetic, and copy standards."
---

# Pinball Heist · Master Craft & Anti-Slop Directive

> **Prime Mandate:** *Pinball Heist* must look, sound, feel, and read like an award-winning hand-crafted indie arcade game—**NEVER** like an AI-generated web template, SaaS dashboard, or robotic Flash clone.

---

## 1. Mandatory Skill Routing by Implementation Task

Before editing code for any surface below, **read the exact vendored skill(s) listed** (never rely on generic instincts):

| Task / Phase | Load These Local Skills First | What They Enforce |
|---|---|---|
| **Any UI / HUD / Workshop / Draft Overlay** | `skills/frontend-design/SKILL.md`<br>`skills/impeccable/reference/craft-floor.md`<br>`skills/impeccable/reference/layout.md`<br>`skills/impeccable/reference/typeset.md` | Kills generic SaaS cards, purple gradients, weak hierarchy, and cramped spacing. |
| **Motion, Card Drafts, Transitions & Touch** | `skills/emil-motion-craft/emil-design-eng/SKILL.md`<br>`skills/emil-motion-craft/animate/SKILL.md`<br>`skills/emil-motion-craft/gestures/SKILL.md`<br>`skills/emil-motion-craft/animation-performance/SKILL.md` | Enforces crisp `<260ms` ease-out/spring curves, compositor-only `transform`/`opacity`, zero jittery touch drags. |
| **Combat Impact, Physics Feel & Juice** | `skills/game-juice/juice-principles/SKILL.md`<br>`skills/game-juice/juice-principles/references/principles.md`<br>`skills/game-juice/juice-apply/SKILL.md` | Grounded hitstop (`18–55ms`), squash-stretch, damped shake, input buffering (`45ms`), and photosensitivity limits. |
| **Procedural WebAudio Music & SFX** | `skills/ui-sound-design/SKILL.md`<br>`skills/ui-sound-design/references/audio-rules.md`<br>`skills/ui-sound-design/references/sound-recipes.md`<br>`skills/ui-sound-design/references/web-audio-api.md` | Translates tactile physical metaphors ("brass clank", "crystal prism") into layered organic WebAudio—zero raw beep tones! |
| **UI Labels, Tooltips, Codex & Store Copy** | `skills/humanizer/SKILL.md`<br>`skills/impeccable/reference/clarify.md` | Eliminates AI hype clichés, robotic phrasing, and bloated descriptions across all UI & CrazyGames listing copy. |
| **Pre-Ship Craft Critique & Audit** | `skills/impeccable/reference/critique.md`<br>`skills/impeccable/reference/polish.md`<br>`skills/emil-motion-craft/review-animations/SKILL.md`<br>`skills/game-juice/juice-scan/SKILL.md` | Final multi-angle heuristic critique, animation code review, and codebase juice audit before Basic/Full Launch. |

---

## 2. Hard Anti-"AI味" (Visual & UI Slop) Red Lines

### Strictly BANNED (Instant Fail in Critique)
- ❌ Default **Inter / Roboto / Arial** fonts or generic dark-indigo-to-purple gradients (`#6366f1 → #a855f7`).
- ❌ Generic Tailwind/SaaS "glassmorphic floating cards" (`backdrop-filter: blur` over muddy boxes) or uniform 3-column sterile boxes with thin 1px grey borders.
- ❌ Glowing neon-on-pure-black `#000000` vector lines that look like a 2012 tutorial demo.
- ❌ Runtime `ctx.shadowBlur` smears that make Canvas sprites look blurry AND tank Chromebook FPS.
- ❌ Emoji used as final production UI/gameplay sprites (emojis are fine *only* in design markdown—in code, EVERY orb, contraption, coin, lock, and mascot MUST be custom pre-baked vector geometry in `atlas.js`!).

### Strictly ENFORCED (Pinball Heist Signature Craft)
- ✅ **Tactile Enamel-Brass Cartoon Craft:** Thick warm-ink outlines (`2.5–3.5px` `#141926`), crisp 2-tone cel shading, upper-left glossy specular crescents, brass rivets, bevel highlights, and physical press-down depth (`translateY(2px)` + shadow compression on active buttons!).
- ✅ **Diegetic Workshop Framing (`16:9`):** Left and right desktop wings look like riveted brass-and-slate machine consoles with live mechanical pressure gauges, animated ammo belts, and glowing indicator lamps—NOT floating HTML boxes pasted beside a canvas!
- ✅ **Asymmetric Focal Hierarchy:** Every screen has ONE unmistakable visual hero (the vault action in-game; Pip + evolving Cannon Rig in Workshop; the `FORGE FUSION` card in Draft) with deliberate breathing room and >7:1 foreground-to-background contrast.
- ✅ **Handcrafted Typography:** Embedded SIL OFL **Rubik Black/ExtraBold** + **Exo 2 / Chakra Petch Bold** with tabular numerals (`font-variant-numeric: tabular-nums`) so climbing scores and gold counters never twitch horizontally.

---

## 3. Hard Anti-"人机味" (Robotic Audio & Music) Red Lines

### Strictly BANNED
- ❌ Naked unshaped `oscillator.type = 'sine'` or `'square'` beeps at fixed frequencies (`440Hz` / `880Hz`).
- ❌ Identical machine-gun repetition when 15 orbs hit in 200ms (causes robotic "buzzing" ear fatigue).
- ❌ Uncompressed overlapping sounds clipping past `0 dBFS`.
- ❌ Sterile elevator-music arpeggios looping mechanically without dynamic reaction to gameplay state.

### Strictly ENFORCED
- ✅ **Layered Physical Synthesis (3-Part Recipe):** Every impact SFX layers **(1) Short filtered noise transient (`6–15ms` wood/brass click)** + **(2) Pitch-swept tonal body (triangle/FM harmonic)** + **(3) Subtle metallic tail/resonance**—using `skills/ui-sound-design/references/sound-recipes.md`.
- ✅ **Organic Micro-Variation:** Every bounce randomizes pitch (`±2.5%`), filter cutoff (`±8%`), and stereo pan (mapped gently to the orb's horizontal `x` position in the arena!).
- ✅ **Musical Combo Architecture:** Bounces climb a real **D-Major Pentatonic scale** (`D4→D6`), crossfading timbre from warm woodblock → polished brass → sparkling crystal bell at combos `10 / 25 / 50`.
- ✅ **Adaptive Dynamic Groove:** Calm, bouncy pizzicato-brass heist bassline during aiming → crisp percussive pulse during flight → upbeat funky Gold Fever brass/hi-hat layer unmuting seamlessly on `100% FEVER`!
- ✅ **Studio Mastering Bus:** Hard **12-voice polyphony limiter** + `25ms` per-SFX debounce + `DynamicsCompressorNode` ceiling at `-3 dBFS` so 64-ball Overcharge cascades sound warm, huge, and velvety on laptop speakers and phones.

---

## 4. Hard Anti-"僵硬感" (Robotic Interaction & Feel) Red Lines

### Strictly BANNED
- ❌ Linear easing (`linear`) on UI panels, cards, popups, or recoil animations.
- ❌ Instant binary pops (enemies vanishing with zero squash/flash/debris; cards snapping open with zero fan stagger).
- ❌ Input dead-air (ignoring taps pressed `30ms` early, or punishing empty clicks by wasting Flipper Charges).
- ❌ Stiff, lifeless mascot (Pip frozen as a static PNG).

### Strictly ENFORCED
- ✅ **Anticipation → Impact → Overshoot Settle:** Cannon recoils backward `6px` and springs back; Draft cards fan out with `40ms` stagger on snappy ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`, `180–240ms`); enemies flash white `45ms` + squash `1.12×/0.88×` on hit.
- ✅ **Purposeful Micro-Hitstop:** Zero hitstop on routine bounces (keeps chaos fluid), **`18ms`** on bumper crits, **`35ms`** on Gold Crit Flipper Slams, **`55ms`** on TNT/Boss Lock breaks, and `0.3×` dramatic slow-mo (`500ms`) on Boss Vault Shatter!
- ✅ **Living Mascot Micro-Life:** Pip tracks your aim vector with his eyes/head, grins & tugs the firing lever on launch, pulls goggles down during Overcharge/Fever, and sweats comically when an enemy hits Row 8.
- ✅ **Generous Human Forgiveness:** `447ms` Magnetic Flipper Catch window, `45ms` pre-contact input buffer, Forgiving Dry-Flip (zero wasted charges), and `48px` vertical touch aim offset on mobile.
- ✅ **Restraint & Accessibility:** Always ship a **Reduced Shake / Reduced Flash** toggle in Settings, and keep flash luminance changes strictly within safe photosensitivity bounds (`skills/game-juice/juice-principles`).

---

## 5. Hard Anti-"AI腔" (Robotic Copy) Red Lines

- ❌ NEVER write: *"Embark on an epic heist!"*, *"Unleash chaotic synergies!"*, *"Master the art of..."*, *"Experience thrilling gameplay!"*, or multi-sentence tutorial walls.
- ✅ **Punchy Arcade-Bandit Voice:** Short, concrete, playful English (2–6 word labels, verb-first tooltips, zero fluff). Every player-facing string and CrazyGames store paragraph must pass a final scrub through `skills/humanizer/SKILL.md`.
- **Examples:**
  - *Bad (AI Slop):* *"Unleash devastating fiery sawblades that elevate your tactical arsenal to unprecedented heights!"*
  - *Good (Pinball Heist):* *"Sticks to bosses for 0.8s, sawing sparks in 6 directions."*
