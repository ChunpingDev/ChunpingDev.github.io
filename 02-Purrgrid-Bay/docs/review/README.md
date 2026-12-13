# Phase 17 visual review

[Drag to compare](index.html) or open the matching file in [before/800x450](before/800x450/) and [after/800x450](after/800x450/). Six principal views also have pairs at 821×462, 907×510, 1280×720, 1920×1080, 390×844 and 360×640. Replace the folder name to compare those. Daily is the reward section scrolled into view. On wide screens it fits on the map without scrolling.

These are author assessments, not player ratings. Read each five-digit score left to right as clarity, hierarchy, style consistency, charm and readability at 800×450. One means blocked, three means usable with friction, four means ready for a player test and five means particularly strong. [Draft](draft/800x450/) and [second pass](pass2/800x450/) preserve interim states. A low score prompted another pass, with at most three design passes per screen. The [pixel counts](../../ops/evidence/pixels.csv) check the scope of change. They do not assign a score.

|View|Before|After|What changed in review|
|---|---|---|---|
|[Board](after/800x450/board.png)|43333|45554|Stronger core, narrower hand, clearer arrow order. Increased the phone mascot after the first pass.|
|[Preview lesson](after/800x450/lesson2.png)|43333|44544|The hint names what the hold predicts.|
|[Square lesson](after/800x450/lesson3.png)|33333|44544|The short refund line leaves room for the square.|
|[Win](after/800x450/win.png)|33323|45554|Mica returns to the receipt. Coin and pier figures stay together on narrow screens.|
|[Failure](after/800x450/fail.png)|32323|44544|Distinguish missing cores from remaining moves and emphasize free rewind.|
|[No groups](after/800x450/stuck.png)|33323|44544|A different heading and the red break explain the lost route.|
|[Recovery](after/800x450/recovery.png)|43333|45544|The second pass lost both button fills. Restored explicit light backgrounds and retested contrast.|
|[Map](after/800x450/map.png)|32333|44544|Three columns expose the gift. Moved the tabs away from the longer heading.|
|[Expert chart](after/800x450/chart.png)|43333|44544|The mode and restrictions appear above the selectable numbers.|
|[Daily chart](after/800x450/daily-puzzle.png)|33333|44444|The day and streak precede the daily board. Space remains under the single daily action.|
|[Shop](after/800x450/shop.png)|32323|44544|Added swatches after the first pass. Categories below the fold scroll.|
|[Insufficient coins](after/800x450/shortfall.png)|32323|44444|The message names a way to earn the difference.|
|[Daily reward](after/800x450/daily.png)|33333|44544|Kept ticket and amount on one line, with a separate claim action.|
|[Claimed](after/800x450/claimed.png)|33333|44544|A tick replaces the amount. The extra gift has a separate confirmation.|
|[Cat album](after/800x450/album.png)|33333|44554|Replaced all-capital cards with 15 illustrated entries and varied eyes and coats.|
|[Settings](after/800x450/settings.png)|33323|45445|Two columns keep the sliders, toggles, language and save state on screen.|
|[Reset](after/800x450/confirm.png)|32323|55444|Explicit consequences and a prominent cancel action.|
|[Help](after/800x450/help.png)|33323|45444|Removed inapplicable guide and Expert lines.|
|[Credits](after/800x450/credits.png)|43323|44444|Aligned short attributions with the title.|
|[Logbook](after/800x450/stats.png)|32323|45444|One value per ruled line, no empty Expert heading.|
|[Restoration](after/800x450/restoration.png)|33333|45554|Lighthouse and new cat sit above the next-board action.|
|[Expert](after/800x450/storm.png)|43333|44544|Locked assists and the short rule are visible together.|
|[Endless](after/800x450/sea.png)|43333|44544|Current and best deliveries share the note line.|
|[Endless win](after/800x450/sea-win.png)|33323|44544|The next board leads and the daily reward stays separate.|
|[Daily board](after/800x450/daily-board.png)|43333|44544|Tide and remaining moves stay in the same positions.|
|[Daily win](after/800x450/daily-win.png)|33323|44544|Separate the personal best from the target and keep copy secondary.|
|[Docks](after/800x450/colored-docks.png)|33333|45544|Diamond and bolt have matching drawn dock signs.|
|[Partial delivery](after/800x450/delivery.png)|33333|44544|Recording exposed a raw SVG string. Show the updated delivery fraction.|
|[Buoy](after/800x450/buoy.png)|33333|44544|The reversal marker has its own ink and rim.|
|[Shape marks](after/800x450/marks.png)|33333|45544|The final pass distinguishes a circle, square, diamond and triangle.|
|[Hint](after/800x450/hint.png)|33333|44544|A targeted instruction accompanies the proved group.|
|[Hint purchase](after/800x450/hint-choice.png)|33323|45444|Compare price and balance before accepting.|
|[Continue](after/800x450/continue-choice.png)|33323|45444|Three extra moves and the cost are separate.|
|[Skip](after/800x450/skip-choice.png)|33323|45444|The choice names the board and 150-coin price.|
|[Double](after/800x450/choice.png)|32323|45444|Show gross payout and fee on distinct lines.|
|[Extra gift](after/800x450/gift-choice.png)|32323|45444|Separate the second helping from the free daily pickup.|
|[Storage warning](after/800x450/temporary.png)|33323|44444|Tell the player to keep the tab open.|
|[Video choice](after/800x450/video-choice.png)|33323|45444|The mock Full build offers an equally sized refusal beside the video, with the coin price below.|
|[Video failure](after/800x450/video-error.png)|33323|45444|The failed option disappears. The balance stays intact and the player can decline.|

## Method

The baseline is the tracked offline player at cf8276f. To recreate it run `git show cf8276f:games/Purrgrid-Bay/Purrgrid-Bay.html > dist/baseline-player.html` with a byte-preserving redirect. Use `node tools/review17.cjs before` then `node tools/evidence17.cjs screens`. Run `node tools/portal-review17.cjs` before the comparison to recreate the two simulated SDK pairs. Run `node tools/gallery17.cjs` to refresh the viewer and `node tools/gallery-check17.cjs` to validate it. The offline script fixes UTC and uses seeded profiles and real moves. English, DPR 1, headless Chrome, reduced motion. [Keyboard view](focus-marks.png) shows a board with marks enabled. Transient audio and input timing are measured separately. Real portal overlays, device rendering and native translation quality remain outside this review.
