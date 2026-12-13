# Purrgrid Bay 4.0

[Offline player](../Purrgrid-Bay.html) · [Operating checklist](../ops/qa.csv) · [Funnel before and after](funnel-comparison.md) · [Release commands](../README.md)

![Mica and the delivery dock](../art/cover-1920x1080.png)

## 01 First minute

The player opens directly on V01. Mica points to a group below the gold core. Clear B4 and then C5 on the settled board. The first three puzzles use short tips in the board view. Only the suggested group is active on V01. V02 and V03 keep proven alternatives active, so experimentation still leads home. Skip turns off the guide without marking a level complete. Previously cleared boards play normally.

On V01–16 a six-second pause can highlight the next group in a solver-proven route without spending a token. Guided boards already show the next move. New activity cancels stale work. No hint, nudge or paid refill is granted on an unknown result.

## 02 Controls and HUD

Tap or click an edge-connected group. Hold to preview its route and release on the same tile to commit. Slide away to cancel. Tab changes controls. The arrow keys move between grid buttons. Enter or Space selects the focused action. U undoes, H asks for a hint and M opens the map, including at results. R restarts a finished board. Dialog close is a focusable button. Escape has no game shortcut.

The ticket shows the level title, remaining moves and pips, delivery progress, the next five tides and a short tip. The first arrow and edge chevrons identify the next slide. The board header gives the three-star target. A low budget changes the meter and plays a soft heartbeat. Movement, delivery, warning and reward information remains available with motion reduced.

## 03 Modes

|Mode|Entry and rewards|Assistance|
|---|---|---|
|Adventure|120 levels in 15 districts. Clears earn coins and up to three stars.|Free undo and rewind. Token hints and proven refills. A skip after three failed attempts unlocks the next run.|
|Expert|12 unchanged boards immediately open. Track best move counts, stars and coins.|No hints, undo, rewind, skip or refill. Separate loss warnings default off.|
|Daily Puzzle|371 UTC boards. First clear per day gives 50 coins. Local sharing and a consecutive streak.|Hints, undo, rewind and proven refills. No medals.|
|Endless|Seeded chains. Each delivery pays five coins. Record the best chain.|Undo, rewind and proven refills. No hints or medals. Restart starts a new chain.|

## 04 Deterministic move order

1. Collect maximal orthogonal groups of at least two identical A, B, C or D symbols. Diagonals never join. Record whether the chosen group contains a solid two-by-two square.
2. Clear the group and any edge-adjacent barnacles. Resolve the displayed tide. Compact all segments toward the arrow, preserving tile order and leaving reefs and remaining barnacles fixed.
3. Each south-edge dock consumes at most one compatible core. Two docks can receive simultaneously. Unmatched cores remain movable. There is no second drift.
4. Pay one move. A qualifying group refunds two once, capped at twelve. A newly formed loop must be cleared on a later turn. A buoy travels with its tile until cleared, then reverses traversal of the cyclic forecast after this drift.
5. Resolve delivery victory before an empty move budget. Otherwise zero moves is flat and no available group is stuck. A board can have legal moves without any possible win.

The engine takes a level, a state and a chosen cell. It reads no DOM, time or random source. Preview does not mutate the input. Every move consumes at least two group tiles. The refill operation only returns a copy with three more moves, capped at twelve.

## 05 Board format and introducing mechanics

Rows are square strings of length five or six. A–D represent cargo, dot is water, # is a reef, * is a breakable barnacle, X is a gold bolt and Y is a blue diamond. Levels specify id, port, initial energy, tide and par. The developer manifest also contains a verified route. Optional ports is an array of zero-based south columns. Optional colors specifies accepted cores in port order. Optional buoy is a zero-based tile index. State includes board, moves used, remaining energy, loop count and optional buoy cell, direction of traversal and tide phase.

|Run|New planning problem|
|---|---|
|V01|Clear supports to bring a core to its dock.|
|V09|Changing tides move cargo in another direction.|
|V17|A reef splits a row or column into independent segments.|
|V25|Two cores share one dock and arrive on separate turns.|
|V49|A barnacle breaks on edge contact before gravity.|
|V57|Twin docks accept independent deliveries on the same turn.|
|V65|Match a bolt or diamond to the correct dock.|
|V73|A buoy reverses the remaining tide cycle once.|

## 06 Difficulty gates

[Balance](../data/balance.csv) · [3.0 baseline](../data/funnel-before.csv) · [4.0 funnel](../data/funnel.csv) · [Chart](curve.svg)

![Shortest path and opening share](curve.svg)

Each run gets 5,000 seeded simulations, drawing uniformly over legal connected groups. The seed resets per board to compare positions consistently. Reusing transitions changes no probabilities. Greedy takes the largest group, breaking ties in board order. Winning-opening ratio counts groups with a winning continuation. Slack is the initial move budget minus the shortest route, excluding future refunds.

|Adventure positions|Minimum random win|Minimum slack|
|---|---:|---:|
|1–3|85% and greedy win|0|
|4–8|60%|3|
|9–16|40%|3|
|17–40|25%|2|
|41–80|15%|2|
|81–120|8%|1|

Each new mechanic introduction after V01 requires at least 70%. Within each district, random win decreases through positions one to five, rises at six, then decreases to a district low at eight. The eighth board may use 60% of its band's normal floor. Budgets never exceed twelve. The generation pass tried additional energy first, then swaps within a mechanic block, then seeded replacements. It kept or reordered 26 original Adventure boards and archived 94 in [archive.json](../data/archive.json). The old V03 rule fixtures remain in opening.json. Daily layouts are unchanged and have two spare moves after reproof. N14 required a second budget adjustment because the shortest route changed. The simulator measures ease of solving. One-minute conversion requires player data.

## 07 Recovery and scoring

Three stars require par or better. One or two moves over par earn two stars and all later wins earn one. Assistance never reduces the rating. Only improvements change lifetime medal totals. Restoring a state uses history, so the move count returns to that point.

A proven loss searches backward for the last winnable state. The result timeline marks the first irreversible step. Unknown predecessors suppress that claim. Free rewind stays available alongside other eligible choices. A flat board offers a single +3 continuation only after proving that exact state. The first is free per profile. Later ones cost 100 coins or an eligible video. Three failed attempts on the same uncleared Adventure level unlock a 150-coin skip or eligible video. Skips are stored separately, keep the board replayable and grant neither coins nor stars. Completing the level later removes the skip.

## 08 Economy

Rated clears pay 10 coins plus five per star and two per unused move. The entire award doubles on first clear. Daily Puzzle and Endless use their separate schedules. Endless accounts for a delivery only once within a board even across undo. The finale animates the stars, coins and restoration progress inside the result. The player can proceed immediately. The larger Next button receives focus.

A new profile starts with three hint tokens. The first hint on each of V01–10 is free. Later requests spend one token, and only after a route has been proved. One token costs 80 coins. The shop also offers six tile themes, eight scarf colors, four boats and four sky palettes for 150–1,200 coins. Re-equipping owned cosmetics is free. Stars remain progress only.

## 09 Daily retention

UTC day zero was Thursday. A stable sort by par splits 371 daily boards into seven bands of 53. Monday through Sunday use bands 0, 1, 4, 2, 3, 5 and 6. Each board occurs once per cycle. Saturday and Sunday get the two hardest bands. Entry captures the day, retry keeps it, and opening from the map reads the day again. An older result cannot overwrite a newer daily best. Copying the square sequence is local, with a selectable fallback.

The map badge and first result expose the gift without delaying entry. Consecutive UTC claims pay 20, 30, 40, 50, 60, 80 and 150 coins. Days three and seven add a token. The cycle restarts after the seventh claim or a missed day. A single extra claim per day is available after the normal gift. Three distinct missions are seeded daily from clears, stars, big groups, Daily Puzzle wins, deliveries and move count. Each pays 30–60 coins automatically once. Clear and Daily Puzzle missions also grant a hint token.

## 10 Harbor and Endless

The full-screen map shows the selected district's building, progress out of eight and rescued cats. Each two cleared levels restore a stage. The ten named districts each rescue one cat. Five more appear at 18, 36, 72, 108 and 144 earned stars. Five mastery districts revisit and combine mechanics. The album shows locked silhouettes and unlock requirements.

Endless tries up to ten candidates, using a seeded generator and cooperative verification. A first search uses a 1,500-state limit. A second validates the final budget of par plus two with a minimum of five. Each three deliveries raise the generated minimum par by one up to six. Exhaustion selects a verified daily board of the corresponding difficulty.

## 11 Rendering and audio

The board reuses buttons and cached SVG fragments. A fixed 24-spark pool, transform and opacity effects, paint containment and paused background motion limit work. Groups of 4–5, 6–8 and 9 or more show escalating praise. Loops flash a gold arc. The final delivery pops leftover groups and flies move bonuses toward the wallet for at most 1.1 seconds. Tap to finish immediately. Normal animation budgets are 310 ms or 365 ms with delivery. One distinct tap can be buffered. The wall clock may exceed these budgets when the main thread stalls.

Mica responds to preview, low moves, delivery, a dead end and inactivity. Web Audio uses a district-dependent lead and separate Expert arrangement. Haptics require opt-in. Pointer and key activation, touch release and click can unlock or resume audio. The interrupted state triggers a resume attempt. Hidden tabs suspend and resume from a fresh scheduling deadline. A host mute overrides local volume.

## 12 Architecture and persistence

Node 24 concatenates the modules in dependency order. The 600,000-byte limit applies to each target. Player HTML includes artwork, fonts, nine locale packs and the bounded solver. Proof routes and debug logging are excluded from releases. Language priority is saved choice, SDK, browser and English fallback. Polish and Turkish use Barlow. System fonts cover Russian.

Search keys include board, remaining moves, tide phase, buoy and traversal direction. The normal cap is 20,000 states. Daily and Endless allow 80,000 after six historical Daily boards exceeded 20,000 under the new budgets. Browser searches yield at approximately five milliseconds and cancel on stale versions. Unknown does not prove a loss.

pgb.v4 migrates old progress without writing to pgb.v3. Existing medals, settings, cosmetics and streaks survive. Unspent star balance converts at 25 coins per star while medal totals remain intact. The record includes statistics, skips, attempts, tokens, claims and mission progress. Writes use a local mirror and debounce SDK Data by 350 ms. The page flushes pending writes on hide. Invalid future records are protected and storage failures surface a session-only notice.

## 13 Regression cases

|Case|Expected behavior|
|---|---|
|R01|Diagonal pairs do not connect. A hollow ring earns no refund.|
|R02|Overlapping squares refund once and respect the cap.|
|R03|Frozen V03 D2 runs flat and undo restores the snapshot.|
|R04|Frozen V03 A2, D2, C5 spends the last move and wins.|
|R05|Frozen V25 delivers on turns four and five.|
|R06|Frozen S01 has three cores and Expert restrictions.|
|R07|Frozen S12 preserves reefs and ends with one move left.|
|R08|Retry across midnight preserves the captured day.|
|R09|Barnacles break only on adjacent clears.|
|R10|Two docks accept simultaneous deliveries.|
|R11|Wrong-color cores remain on the board.|
|R12|The marker moves with the tile, then reverses tides once.|
|R13|Seed and fallback are reproducible and verified.|
|R14|Refill cannot be sold for a lost or unverified state.|
|R15|A skip pays no reward and charges at most once.|
|R16|An idle nudge requires a solver-proven step.|

## 14 Playtest study

Use [the playtest sheet](../ops/playtest.csv) with fresh profiles and experienced participants. Observe first tap, first delivery, one-minute survival, reopening the map, first independent level, use of free rewinds, voluntary retry, token spending and Daily Puzzle recall. The offline debug copy requires the debug query. Export its in-memory CSV before closing the tab. Never place a real player identifier in the shared sheet.

## 15 Release checks

Follow [README](../README.md) to rebuild each package. Check all proofs, gate the funnel and run the Node tests. Chrome and Edge replay every cell and move count. Separate scripts cover translated layouts, nested paths, rotation, gesture cancellation, local saves, reward callbacks and banner removal. A synthetic timestamp test compares 60, 144 and 165 Hz state hashes. See [QA](../ops/qa.csv) for measured timings, open failures and required devices.

## 16 Package boundaries

Basic is a self-contained offline page. CrazyGames Basic enables v3 lifecycle, locale, cloud data and mute events with advertising code removed. Full adds optional ads through the CrazyGames SDK. Only the chosen index.html belongs in a submission. The files have not been uploaded.

## 17 Store and captures

[Store copy](../ops/store-en.md) · [160 px comparison](../art/thumbnail-check.png) · [Credits](../CREDITS.md)

A emphasizes the dock and core and B emphasizes Mica. Both have landscape, square and portrait artwork. The 30 fps silent previews begin with A, show a ten-tile clear on V51, color matching on V65 and a lighthouse restoration with Pip on V08. The v4 clips contain 528 frames, lasting 17.6 seconds. The prior files remain available for comparison.

## 18 Full integration

After V03 is cleared, Next on a win, restart on a failure and continuing Endless are potential midgame breaks. The SDK manages frequency. No map, shop, settings or help action requests a midgame. A rewarded continuation offer excludes a midgame at that same break, including on decline. The request locks input and mutes only once playback starts. Error, timeout and no fill unlock without credit. Only the finish callback grants a reward.

Reward choices open in a paused dialog with a video icon and equally styled decline. The currency paths are 80 coins for a hint, 100 for a proven continuation, 150 for a skip, half the win award capped at ten coins for doubling it, and ten coins for a second daily claim. The latter two are tuning choices for playtesting. Successful rewarded hints have a visible 60-second cooldown. Rewarded rescue offers are spaced by at least 90 seconds. No ad is necessary for progression. Ad blocking or SDK failure removes the video choices.

Map and result banners require a session average of at least five seconds per view, space for the placement and separation from buttons. One slot allows 728×90 on desktop or 320×50 on mobile with an 18 px gap. The SDK clears it on exit. Validate real ad display, overlay stacking, account synchronization and the release configuration in Preview.

Implementation references are the [advertisement requirements](https://docs.crazygames.com/requirements/ads/), [video callback reference](https://docs.crazygames.com/sdk/video-ads/), [banner reference](https://docs.crazygames.com/sdk/banners/) and [puzzle monetization guide](https://docs.crazygames.com/resources/monetizing-puzzle/).

## 19 Launch decisions

Record impressions and CTR for each cover separately. Compare device and traffic cohorts. Targets are at least 80% of visits reaching a minute of play, ten minutes average playtime and 10–15% day-one return. The simulator provides no evidence of those player outcomes. Treat them as hypotheses until live data, platform acceptance and human review are available. Resolve the frame-rate, input latency and heap concerns in the [task list](../ops/tasks.csv) before calling the candidate performance-qualified.
