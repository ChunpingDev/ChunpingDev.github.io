# Pinball Heist · Vendored Craft & Anti-Slop Skills Suite

All open-source Agent Skills below have been vetted for permissive licensing (**MIT / Apache-2.0**), stripped of unnecessary binary bloat, and downloaded directly into `Pinball-Heist/skills/` so any coding agent executing **Phases 1–6** can load them immediately without network downloads.

---

## 1. Quick-Start Invocation (For Any Future Coding Agent)

Before editing UI, Canvas rendering, physics feel, WebAudio synthesis, or copy in `Pinball-Heist/`, load the project orchestrator first:

1. **Always start here:** [`pinball-heist-craft/SKILL.md`](pinball-heist-craft/SKILL.md) — Maps every implementation phase to the exact vendored skills below and enforces hard Anti-AI-Slop & Anti-Robotic red lines across **Art/UI, Audio/Music, Interaction/Juice, and Copy**.
2. **Then load the matching specialist skill(s) from the table below.**

---

## 2. Installed Skills Catalog (Pinned Commits & Licenses)

| Local Folder | Dimension Covered | Upstream GitHub Repo | Pinned Commit | License | Key Entry Files |
|---|---|---|---|---|---|
| [`pinball-heist-craft/`](pinball-heist-craft/SKILL.md) | **Master Orchestrator** (Art, Audio, Feel, Copy Anti-Slop Rules) | Project-native | `v1.0` | Project | [`SKILL.md`](pinball-heist-craft/SKILL.md) |
| [`frontend-design/`](frontend-design/SKILL.md) | **UI Aesthetic Direction & Anti-AI-Slop** | `anthropics/skills` | `c82f95bc` | Apache-2.0 ([`LICENSE`](frontend-design/LICENSE)) | [`SKILL.md`](frontend-design/SKILL.md) |
| [`impeccable/`](impeccable/SKILL.md) | **Design Director Suite** (`polish`, `critique`, `bolder`, `colorize`, `typeset`, `layout`, `delight`, `audit`, `harden`, `onboard`) | `pbakaus/impeccable` | `6a5c9468` | Apache-2.0 ([`LICENSE`](impeccable/LICENSE)) | [`SKILL.md`](impeccable/SKILL.md) · [`reference/craft-floor.md`](impeccable/reference/craft-floor.md) · [`reference/critique.md`](impeccable/reference/critique.md) · [`reference/polish.md`](impeccable/reference/polish.md) |
| [`emil-motion-craft/`](emil-motion-craft/emil-design-eng/SKILL.md) | **Top-Tier Motion, Curves, Touch Gestures & 60fps UI Taste** | `emilkowalski/skills` | `8191efe1` | MIT ([`LICENSE`](emil-motion-craft/LICENSE)) | [`emil-design-eng/SKILL.md`](emil-motion-craft/emil-design-eng/SKILL.md) · [`animate/SKILL.md`](emil-motion-craft/animate/SKILL.md) · [`animation-performance/SKILL.md`](emil-motion-craft/animation-performance/SKILL.md) · [`gestures/SKILL.md`](emil-motion-craft/gestures/SKILL.md) · [`review-animations/SKILL.md`](emil-motion-craft/review-animations/SKILL.md) · [`learn-taste/SKILL.md`](emil-motion-craft/learn-taste/SKILL.md) |
| [`game-juice/`](game-juice/juice-principles/SKILL.md) | **Game Feel, Hitstop, Shake, Squash-Stretch & Feel Audit** (Swink/Schell/Hodent) | `m4bwav/game-juice` | `eca9bb9f` | MIT ([`LICENSE`](game-juice/LICENSE)) | [`juice-principles/SKILL.md`](game-juice/juice-principles/SKILL.md) · [`juice-scan/SKILL.md`](game-juice/juice-scan/SKILL.md) · [`juice-apply/SKILL.md`](game-juice/juice-apply/SKILL.md) |
| [`ui-sound-design/`](ui-sound-design/SKILL.md) | **Procedural Web Audio API Synthesis & Organic Sound Recipes** | `dannyjpwilliams/ui-sound-design-skill` | `6cb4be41` | MIT ([`LICENSE`](ui-sound-design/LICENSE)) | [`SKILL.md`](ui-sound-design/SKILL.md) · [`references/sound-recipes.md`](ui-sound-design/references/sound-recipes.md) · [`references/audio-rules.md`](ui-sound-design/references/audio-rules.md) · [`references/web-audio-api.md`](ui-sound-design/references/web-audio-api.md) · [`assets/sound-preview.html`](ui-sound-design/assets/sound-preview.html) |
| [`humanizer/`](humanizer/SKILL.md) | **Anti-AI-Writing & Natural Copy Scrubbing** | `blader/humanizer` | `5b35b0f0` | MIT ([`LICENSE`](humanizer/LICENSE)) | [`SKILL.md`](humanizer/SKILL.md) |

---

## 3. Recommended Phase-by-Phase Execution Checklist

- **Phase 1 (Kinetic Core):** Read `pinball-heist-craft` + `game-juice/juice-principles` + `emil-motion-craft/gestures`.
- **Phase 3 (Workshop & Draft UI):** Read `frontend-design` + `impeccable/reference/craft-floor.md` + `impeccable/reference/layout.md` + `emil-motion-craft/animate`.
- **Phase 4 (Art Polish & Procedural Music/SFX):** Read `impeccable/reference/colorize.md` + `impeccable/reference/delight.md` + `ui-sound-design` (test sounds interactively via `ui-sound-design/assets/sound-preview.html`!).
- **Phase 5–6 (Pre-Launch Polish & Store Copy):** Run `game-juice/juice-scan` + `emil-motion-craft/review-animations` + `impeccable/reference/critique.md` + `impeccable/reference/polish.md` + `humanizer` on all UI strings and CrazyGames store copy!

> **Note:** Keep `skills/` strictly as development/agent tooling—`tools/build.cjs` only bundles `src/` and `art/fonts/`, so vendored skills add **0 bytes** to CrazyGames player packages!
