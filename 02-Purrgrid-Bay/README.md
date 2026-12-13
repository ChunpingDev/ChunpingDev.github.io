# Purrgrid Bay · Phase 17 candidate

[Play offline](Purrgrid-Bay.html) · [Phase 17 verification](ops/phase17-report.md) · [Before and after](docs/review/index.html) · [Scorecard](docs/review/README.md) · [Design and rules](docs/Game-Design.md) · [Funnel comparison](docs/funnel-comparison.md) · [QA](ops/qa.csv) · [Tasks](ops/tasks.csv) · [Store copy](ops/store-en.md)

The first level opens directly on the board. Tap the highlighted group. Hold to preview, slide away to cancel and watch the chevrons for the next tide. U undoes, H requests a hint and M opens the map. Tab and the arrow keys move focus. Enter or Space activates the focused action. R restarts at results. Escape is reserved for the host.

## Packages

Use Node 24 from this directory. No installation is needed for proof, unit, build and package checks. Each command writes its own dist folder and updates Purrgrid-Bay.html. Run the offline build last to restore the local player.

```sh
node tools/build.cjs --target=crazygames --ads=off
node tools/preflight.cjs dist/crazygames-basic --target=crazygames-basic
node tools/build.cjs --target=crazygames --ads=on
node tools/preflight.cjs dist/crazygames-full --target=crazygames-full
node tools/build.cjs
node tools/preflight.cjs dist/basic
```

Only the index.html in the chosen folder belongs in a player package. The offline version makes no network requests. For CrazyGames Basic Launch use crazygames-basic with the SDK but no ad requests. The full target is for approved monetization testing. It is still awaiting real portal and device verification. Folder outputs are ignored by Git. The offline root HTML is tracked.

## Verification

```sh
node tools/reproof.cjs
node tools/check.cjs
node tools/funnel.cjs
node --test
node tools/fonts.cjs
```

For non-destructive release checks use `node tools/verify17.cjs local` with Playwright on NODE_PATH. This runs the reproof and legacy screenshot scripts in a dist mirror. A direct reproof rewrites the developer manifest and proofs. Check regenerates balance.csv and the SVG curve. Funnel runs 5,000 seeded legal-group playouts per board, writes data/funnel.csv and exits nonzero for a missed gate. data/funnel-before.csv records the 3.0 baseline. Keep frozen data/opening.json fixtures unchanged. data/archive.json holds replaced boards. To reproduce the original generation pass, pass tools/rebalance.cjs a copy of the 3.0 levels manifest in a scratch checkout. Do not run generators against a release checkout unintentionally.

The deterministic engine and cooperative solver are src/engine.js and src/solver.js. Puzzles ship without route data. v4 stores progress under pgb.v4, imports pgb.v3 or pgb.v2 without changing them and uses a local mirror for SDK saves. No account is needed for offline play.

## Optional browser checks

The scripts use Playwright from an existing Node module path with Chrome and Edge. The optional offline debug build writes dist/debug/index.html and requires the URL query ?debug=1. Use a disposable profile. The CSV log stays in memory until export.

```sh
node tools/build.cjs --debug
node tools/build.cjs
node tools/browser.cjs
node tools/flows.cjs
# Legacy screens writes docs/screens. Use the verification mirror for archived media.
node tools/layouts.cjs
node tools/locales.cjs
node tools/edgecases.cjs
node tools/sdk-smoke.cjs
node tools/audio.cjs
node tools/release.cjs --soak
node tools/frames.cjs
node tools/portal-review17.cjs
node tools/evidence17.cjs screens
node tools/gallery17.cjs
node tools/gallery-check17.cjs
node tools/evidence17.cjs speed
node tools/mix17.cjs
```

Generate the SDK packages first for the smoke tests. They intercept the loader and exercise simulated success, no fill, blocking and errors. The release check uses loopback HTTP with Chrome network emulation. Run the CPU sample separately. Hardware refresh-rate testing remains open; the Node cadence suite simulates timestamps.

## Media

[160 px cover comparison](art/phase17/proof-160.png) · [Wide preview](video/preview-wide-phase17.mp4) · [Tall preview](video/preview-tall-phase17.mp4) · [Asset review](ops/assets-review.md)

Run `node tools/covers17.cjs` then `node tools/evidence17.cjs media` to regenerate this iteration. Chrome captures real board moves on seeded profiles. The previous sets, MP4s, MP3 and PDF remain archived. See [credits](CREDITS.md) for font notices.

This candidate has not been submitted or published. The commercial targets require real audience data. See [the changelog](CHANGELOG.md) for measured limits.
