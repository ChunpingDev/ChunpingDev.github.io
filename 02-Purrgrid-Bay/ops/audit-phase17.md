# Phase 17a audit

Reviewed 5fe68a2..cf8276f, including the source changes, packaging, tests and generated outputs. [Original console transcript](evidence/baseline/gates.txt) includes all commands and exit statuses. Node 24.22.3 and Playwright 1.62.1 were already present. Use `node tools/verify17.cjs local` with Playwright on NODE_PATH. The runner copies the actual reproof inputs and legacy screenshot script into dist before running them, preserving prior media and comparing both generated JSON files byte for byte. Browser captures used Chrome 158.0.8127.108, a fixed UTC day, reduced motion, a clean English profile and legal DOM moves. The failure is V04 with a provable refill. The gift lives on the map, so daily.png scrolls it into view. At large sizes the entire map fits, making those two frames identical.

## Findings

No P0 observed. P1 means misleading gameplay or a missed performance target. P2 covers presentation, edge cases and maintenance.

|Severity|Evidence|Disposition|
|---|---|---|
|P1|The hint control was active even on a proven loss (V24, index 16) and while proof was pending. Redemption itself required a route.|Disable until a nonempty solution exists. Keep checks tied to the state revision. Regression check in review17.|
|P1|A basic build followed by a full build in the same Node process deleted watch from the cached packs. CLI runs in separate processes hid the problem.|Copy packs before stripping labels. Regression covers all nine.|
|P1|Chrome 4× at 800×450 reported 40.5 fps, p95 49.9 ms, worst gap 583.1 ms. The script exits zero regardless of throughput.|Retest after art and motion.|
|P2|Migration discarded seenTips.hintSeen. The old stored balance is unspent stars and differs from earned medals.|Keep the flag. Extend migration test. Medals, owned items, selected styles, night record, streak, settings and stats survive. Cats are derived from the same milestones. No evidence of a second conversion.|
|P2|A bonus gift dialog could debit yesterday's fee after UTC rollover. Token counts stayed stale behind the shop and gift panel.|Check the current day before charging and refresh the hint counter.|
|P2|Unreachable tokenNow route duplicated the hint purchase path. The player still contained a debug focus selector.|Remove the dead branch and strip the selector with the debug build guard.|
|P2|Repeated star markup, restoration counts and redundant solver lookups. Credits contain a hardcoded subtitle. Mission labels reuse unrelated nouns. Tip lengths vary.|Consolidate presentation and localize in later modules. No executable TODOs, debugger or console logging found in player source.|
|P2|The embedded fonts lack Cyrillic. Lilita misses some Polish and Turkish characters.|Use explicit fallback and inspect layout. Native checks remain open.|

## Platform and proof review

No watch control in either ad-free target. Double and extra are also coin purchases. Full launch requires the SDK and eligibility. Only adFinished settles true, including when callbacks arrive twice. Error, timeout and rejected promises resolve false. Map, help, tabs, settings, level selection and shopping have no break calls. Only next board, failed retry and continuing Endless go through the natural-break hook. Escape has no shortcut. The dialog cancel handler suppresses default closure. SDK tests intercept the loader and cannot establish live fill. Refill and idle guidance require a solver route. Unknown, interruption, exhausted refills and Expert are excluded. The first three lessons use proved groups. The nine packs have matching ordered keys. The first pass checked scalar values. A subsequent nested-array check found all 15 English place names and all nine style names copied into every pack. Phase 17e localized both arrays, retaining cat names across markets.

## Baseline inspection

[Before captures](../docs/review/before/) are grouped by viewport. Each folder includes board, win, fail, map, shop and daily. The 800×450 folder also covers secondary dialogs and alternate modes.

|Viewport|Observed defects|
|---|---|
|800×450 and 821×462|P2. Mica vanishes at results. The gift action is below the fold and the map cuts through the navigation row. The pointer obscures a shell and the dock marker touches the tile.|
|907×510|P2. Result mascot still absent. Duplicate lighthouse panels compete with level selection. Dense shop buttons read as a keypad.|
|1280×720|P2. Shop leaves wide gutters but scrolls. The result stacks three unrelated priorities in the center.|
|1920×1080|P2. Narrow result and shop type, empty lower map, tiny face. Heavy button shadows compete with the board.|
|390×844|P2. Rewind number wraps alone. A tall Expert strip pushes the puzzle down. Map repeats the building.|
|360×640|P2. Final gift token wraps under the amount. Dock and core nearly merge. The fail action sits against the bottom edge.|
