# Purrgrid Bay · Phase 17 verification

13 December 2026, Windows. [Open the player](../Purrgrid-Bay.html) · [Compare screens](../docs/review/index.html) · [View both cover sets](../art/phase17/proof-160.png) · [Watch wide](../video/preview-wide-phase17.mp4) · [Watch tall](../video/preview-tall-phase17.mp4)

The performance requirement is still open. The sustained Expert run averaged 54.62 fps at 800×450 with 4× CPU slowdown. V51, which includes three ten-tile wins and restarts with audio running, was slower. Treat this as a local review candidate.

## Modules

All modules used the existing Node 24.22.3 toolchain. The browser harness resolves the already installed Playwright 1.62.1 from NODE_PATH. No additional player libraries were installed. Native Windows Chrome 158.0.8127.108 ran headless. The replay exercised the same routes on Edge. Assertions now read the revised labels and count SVG stars.

|Module|Commit|Changes and verification|
|---|---|---|
|0 · audit|e543b03|Reviewed 5fe68a2 through cf8276f. [Audit](audit-phase17.md), [raw baseline](evidence/baseline/gates.txt), [post-fix run](evidence/audit/gates.txt). Fixed v3 flag loss, build-order contamination, stale gift purchases and hint eligibility.|
|1 · tools|3e3e3ba|[Research and pin records](tooling.md). Adopted Humanizer 4.0.0 as editorial guidance and the Pixelmatch 8.0.0 comparator under tools/vendor, with licenses. No skill executables or package installers.|
|2 · illustration|93dce7e|[Art guide](../docs/art-bible.md). Original SVG ticket, Mica, silhouettes, two-tone ink drawings and pictograms. Three independently randomized idle actions. Static fleck pattern and cached harbor. Checked all six requested states in seven viewports.|
|3 · motion|5101454|[Motion timings](../docs/motion.md). Impact hold, staged drift, dock landing and payout run within the turn. Replaced the blocking overlay with a result that accepts input during celebration. Two feedback tests passed at this checkpoint. Final profiling below.|
|4 · voice|7959d5f|[Voice guide](../docs/voice.md), [listing](store-en.md), all nine packs, 15 cat biographies, place names, explicit job verbs and cosmetic names. Humanizer 4.0.0 guided the English pass. Automated order, tip and content tests passed. Eight translations need native review.|
|5 · sound|f616a54|The notes D, A, F sharp and high D form the ferry call. Added softer partials, randomized attacks and pitch, rising group and combo notes, bounded output. [Headless audio results](evidence/mix.csv).|
|6 · launch art|69297a6|[Six covers and two previews](assets-review.md). Lilita One from the existing OFL font files. Chrome WebCodecs H.264, 517 frames at 30 fps per cut. A recording exposed SVG text after the first delivery on a twin board. Fixed the counter and recaptured.|
|7 · review|Phase 17h|[Scores](../docs/review/README.md), [test script](playtest-script.md), [QA rows](qa.csv), [Pixelmatch 8.0.0 results](evidence/pixels.csv). Addressed contrast, keyboard visibility, crowded dialogs, shortfall feedback and stale test wording. The final rerun uses the current player for media.|

## Immutable inputs and packages

Each build folder contains only index.html. Offline basic is also the tracked Purrgrid-Bay.html. The two portal targets load the SDK, with ad requests restricted to Full. Debug is for local QA. The existing 600,000-byte gate remains in force. [Checksums](evidence/sha256.csv) include the videos, PNGs, engine and fixtures. The engine, opening, levels and proof bytes were compared with cf8276f. Reproof also regenerated both manifests in an isolated directory and returned byte-identical output.

|Target|Bytes|SHA-256|
|---|---:|---|
|basic|453232|`9b5b03b6571db6ec4f9973ee0f9ec4d1a84edcd8e189297e32b6a95346f7830b`|
|crazygames-basic|453565|`2a3b6b3b6e22d189fe35fc1218ce8356a9981dd661da36f9954ab7b3b4dce8f6`|
|crazygames-full|461166|`0f5cde919a66c51ccce6148a875af838a971e60453053f4cb25753a0cf2d6808`|
|debug|455290|`a42cdeb1e1aa33a9c779b4db21f149c9cdf5e5161469e417b16aaa79ea70580e`|

## Required checks

All 22 commands in the [final console transcript](evidence/final/gates.txt) exited 0. The [candidate transcript](evidence/candidate/gates.txt) preserves two failures caused by assertions for outdated UI labels. The storage test now compares the complete localized warning and the embedded keyboard test compares the map title with the pack. Both passed on rerun. The independent performance checks below still fail their stricter threshold.

|Check|Observed output or result|
|---|---|
|node tools/check.cjs|120 Adventure, 12 Expert and 371 Daily boards. Actual per-mode counters are in the transcript.|
|node --test|41 passed, 0 failed, 0 skipped. Baseline had 39 tests.|
|node tools/funnel.cjs|503 levels with 5,000 playouts each and zero violations|
|node tools/reproof.cjs|Exit 0, no console text. levels.json and proofs.json both byte-identical.|
|node tools/build.cjs|Offline, both portal modes and offline debug built.|
|node tools/preflight.cjs|All three release folders passed the exact bundle, file count, size and URL checks. Debug has no release preflight target.|
|Browser routes|Chrome and Edge each reported 503 runs and 2285 moves. Offline HTTP request traps remained empty.|
|Flows, screens, layouts, locales, edge cases|21 legacy layouts and 12 legacy screenshots, 14 HUD sizes for English, French and Russian, all nine language switches, malformed saves, drag cancel and UTC rollover passed.|
|SDK smoke|Simulated off, adblock, outage, no-fill, five placements, break pacing and banner cleanup passed.|
|Real-time audio|Chrome S01 peak 0.1915241777896881 linear.|
|Loopback release soak|Ten cold loads, median 611 ms. Nested path, rotation and keyboard passed. 1,452 nodes and 88 listeners at both 30 and 300 boards. Heap grew from 4,657,464 to 4,878,732 bytes.|
|Original frames script|261 intervals, 51 fps, p95 33.3 ms, worst 150.1 ms, 14 gaps over 20 ms. Baseline 40.5 fps. This check reports a measurement even below target.|

The [image and interaction checks](evidence/screens.txt) and [recording run](evidence/media.txt) write separate evidence. The [earlier release run](evidence/release/gates.txt) was captured before the last optimizations. Use the final transcript for release checks and bytes.

## Screen and accessibility evidence

The [local viewer](../docs/review/index.html) pairs 39 named views at 800×450 and six of those views at six more sizes. The resulting 75 comparisons are under [before](../docs/review/before/) and [after](../docs/review/after/). The [scorecard](../docs/review/README.md) records individual judgments for clarity, hierarchy, consistency, charm and readability. These scores come from visual review by the author. The [gallery test](evidence/gallery.txt) decoded both sides of every pair, checked each natural size, dragged the slider, operated it by keyboard and tested the narrow layout.

The second review found a real regression. [Six samples](evidence/pass2-contrast.json) on the recovery buttons measured 1:1. After fixing the backgrounds, [73 offline captures](evidence/after-contrast.json) produced 5,445 contrast samples, with a minimum of **5.88:1**. Two [mock SDK states](evidence/portal-review.txt) contributed 33 samples at 8.35:1 or better. The check takes the computed foreground, hides the text and samples the rendered surface at up to three points per visible text fragment. The logo uses its solid ink outline. The pass covers English static states, excluding native select options and animation transients. It is not an accessibility certification.

[Keyboard and mark checks](evidence/screens.txt) cover Tab navigation on the board, map and settings, persisted shape marks and no shortcut on Escape. The full-target error case consumed no coins and gave no hint. The simulator did not contact the live ad service.

## Timing and sound

[Dedicated CPU run](evidence/speed.txt) records separate scenarios. Use a quiet host, the offline build and `node tools/evidence17.cjs speed`. Only the original frames script reports a number without enforcing a threshold. The two new probes return nonzero for a missed target. Intervals include stalls. The Expert test resolves fixed cell centers before sampling and sends real mouse clicks every 900 ms. Its locator-based check remains available with `--locator`. Use the V01 test alone to compare against the original 40.5 fps. The larger Expert boards and V51 have different workloads.

|Chrome 4× at 800×450|Observed|Status|
|---|---|---|
|S01 / S02 / S03 with audio|53.3 / 55.0 / 55.6 fps, combined 54.62|Missed 55|
|V51 repeated wins with audio|46.1 fps, release 279–380 ms for six inputs|Frame rate missed, sampled lock below 450 ms|
|V51 reduced motion|52.7 fps, no CSS or Web Animations events, audio running|Motion preference passed|
|V01 synthetic clear, win, restart|46.9 fps, 23 intervals above 20 ms, worst 183.3 ms|Missed 55|

The sampled lock is the interval from pointer release through the observed board busy state clearing. It includes synchronous result work. Previous [first](evidence/speed-first.txt), [second](evidence/speed-second.txt), [third](evidence/speed-third.txt), [staged](evidence/speed-stage.txt) and [cached](evidence/speed-cached.txt) runs preserve the slow outliers. Preparing the receipt during drift and sharing decoded tile designs reduced redundant work. Device-independent timing is unverified.

The offline mix test renders the production graph at 48 kHz, mono, two seconds per case with a seeded variation source. Thirteen isolated effects peaked between −17.68 and −11.95 dBFS. The full-volume music and overlapping actions peaked at **−5.81 dBFS** with **−22.22 dBFS RMS** over the whole window. The separate real-time S01 test reports a linear sample peak. These tests measure sample amplitude, not perceived loudness on phone speakers.

## Open issues

- P0. No unresolved blocker found in the automated local checks.
- P1. The 55 fps requirement remains unmet. The first win and repeated board resets still drop frames at 4×. Simulated SDK outcomes cannot verify real ad inventory, host mute behavior, cloud writes or portal approval. Test these on the intended portal before launch.
- P1. Physical iOS, Android, touch latency, hardware refresh rates and portal preview were not run because no such devices or portal sessions were available.
- P2. Russian uses system font fallback. Native language checks, speaker listening sessions, ten human playtests and a live cover experiment were not run. No retention, preference or click-through data is claimed.

No upload, publication or push was made. The prior media and the work outside the game directory were left in place.
