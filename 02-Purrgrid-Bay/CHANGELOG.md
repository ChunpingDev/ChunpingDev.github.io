# Phase 17 · 2026-12-13

- Revised the game artwork, input feedback, English voice and eight translations. Added an offline screenshot comparison and two new cover sets with matching silent gameplay cuts.
- Preserved the engine, level data, proofs and existing artwork. The standalone player still opens directly on the board.
- [Verification results](ops/phase17-report.md) include the known CPU performance shortfall. Real devices, portal validation, native review and human playtests remain open.

# 4.0 release candidate · 2026-12-12

- Phase 9 measured 5,000 seeded playouts per board, rebalanced Adventure, archived 94 boards and rebuilt every proof. N14 opened a shorter route when given more moves, so the final packaging pass adjusted it again. Six historic Daily boards needed more than 20,000 states. Daily and Endless now allow 80,000 and retain cooperative search.
- Phase 10 awards stars by moves alone. Undo and rewind are free outside Expert. Proofs gate refills and idle nudges. Skips are recorded separately.
- Phase 11 added an in-board tutorial, nine localized HUDs, edge arrows and the M shortcut for maps. Escape remains with the host.
- Phase 12 added a one-tap buffer, size-dependent effects, a skippable finale and animated results.
- Phase 13 introduced v4 migration, coins, tokens, missions, gifts, full-screen restoration and 22 cosmetic purchases. A daily gift can be claimed without watching anything.
- Phase 14 separated offline, SDK Basic and SDK Full. Full offers five optional rewarded choices, paced transitions and dwell-gated banners. The HUD hint opens a paused choice because the platform restricts active-board video prompts. The coin price for an extra gift is ten. Doubling costs half the award rounded down, capped at ten. Review these two fees during playtesting.
- Phase 15 added a bounded effect pool, CSS containment, additional audio activation events, interruption recovery and deterministic cadence tests.
- Phase 16 refreshed the three packages, store copy, two complete cover sets and both 17.6-second preview videos. The previous clips remain untouched.

## Candidate checks

The final offline page is 426,500 bytes. All three packages passed preflight. The 503 proofs and 2,285-move UI traces passed in Chrome and Edge. The 39 Node tests include simulated 60, 144 and 165 Hz replay with identical state hashes. The final ten cold loads had a 595 ms median and 1,311 ms maximum.

Three performance goals remain open. One synthetic click burst immediately after launch took 1,965 ms to reach the second commit. Three warmed runs took 450, 321 and 323 ms. Each burst committed only the two distinct taps. The final Chrome 4× test averaged 36.4 fps against 55. During the 300-board soak the post-GC heap rose by 197,964 bytes from the first 30-board checkpoint. Node and listener counts stayed fixed. Real-device audio, high-refresh hardware, real ad fill, SDK cloud data, portal preview, native language review and user KPIs remain unverified. See [QA](ops/qa.csv), [tasks](ops/tasks.csv) and [the funnel](docs/funnel-comparison.md).

---

# 3.0 release candidate · 2026-12-12

1. Split the client into modules and shared a bounded solver with the proof tools. Phase 1 grew by 5,229 bytes. The ten reference PNGs matched with deterministic software rendering.
2. Added loss detection, a failure timeline, rewind to a proven position and in-run hints. Storm assistance stays locked.
3. Rebalanced the opening five boards, established V06 as the largest-group trap and added the gesture, tide and battery cues. The old one-charge V03 is preserved as a regression fixture. The live D2 opening still loses.
4. Added v3 migration, harbor rebuilding, a cat album, cosmetics, statistics and 53 UTC weeks with streaks, first-clear rewards and local sharing.
5. Added barnacles, twin docks, colored cores, reversing buoys and seeded Open Sea. Four mechanic introductions have separate commits and five additional mastery routes bring Voyage to 120 while preserving eight runs per district.
6. Replaced abstract cargo with harbor art, added accessibility marks, Mica states, adaptive music, effects and incremental tile updates.
7. Added nine language packs and an optional CrazyGames target. Free hints remain available without limits. An optional rewarded hint is offered only between eligible successful Voyage runs so no active board is interrupted.
8. Added keyboard and rotation checks, opt-in offline logging, the illustrated district navigator and release testing. Regenerated covers and silent MP4 previews from actual play. Chrome WebCodecs replaced the unavailable local FFmpeg workflow.

## Verification and open work

The basic player is 389,421 bytes. All 503 boards reprove. Chrome and Edge each replayed 2,546 moves. All 22 Node tests passed. The latest ten simulated cold starts took 518–672 ms. The full hash, performance samples and remaining gates are in [QA](ops/qa.csv).

Chrome at 4× CPU throttling averaged 44.4 fps in the final animation sample, below the 60 fps target. The 300-board soak kept 1,481 DOM nodes and 81 listeners. Post-GC heap rose from 4.45 MB at 30 to 4.62 MB at 300. A strict zero-growth claim is unverified. Further profiling remains open. The 5 ms search slice is a cooperative target, with no hard real-time guarantee during GC.

Physical devices, assistive technology, native copy review, real platform ads and cloud saves, publication rights and user testing remain open. No production submission or analytics collection has taken place. The archived PDF and S01 MP3 describe version 2. The current guide is [Game Design](docs/Game-Design.md).
