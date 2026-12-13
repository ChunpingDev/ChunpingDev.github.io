# Weight on the water

Let the gap left by the move explain the next slide. Increase the displacement and the pause with group size. Keep the same input rhythm.

|Beat|Timing|Curve and distance|
|---|---|---|
|Anticipation|First 28 ms of a 104 ms clear|Ease in, squash to 78% height, then stretch to 116%.|
|Impact|Groups of 6 or more hold the compressed pose for another 48 ms|Flat segment in the keyframes. Only 9 or more tiles and deliveries move the camera, at most 3 px for 130 ms.|
|Drift|176 ms, up to 24 ms stagger|Draw back 3% of a cell, slide along the tide and pass the landing by 3%. Use cubic-bezier(.2,.78,.24,1) on the slide.|
|Dock|212 ms|Keep the core round on approach, squash at the waterline and drop it below the lip. Rebound the dock for 150 ms.|
|Settle|Final 20% of travel|Ease out to exact cell centers. Schedule input release at 275 ms for ordinary moves and 236 ms for deliveries. Add 48 ms on groups of six or more. The last visual frames can overlap the next action. One buffered tap remains available.|
|Payout|260 ms pop, 480 ms count|Rise from the printed figure. Show the result immediately at delivery. Leaving skips the remaining flourish.|

Only transforms and opacity animate. Pool eight spray drops. Use two per feedback tier and one score pop per payout. Leave the receipt free of confetti. Reduced motion gives immediate state changes and final figures. No forced waiting for a celebration. Use the arrow, silhouette and text even with sound muted.

## Checkpoint

The stock synthetic click test returned 301 intervals at 50.2 fps with 22 gaps above 20 ms. The separate trusted mouse probe (tools/feel17.cjs, V51, audio running, 4× slowdown) returned 45.2 fps and observed pop, scatter, WAAPI and impact. Reduced motion returned 51.6 fps with zero animations. HUD mutation latency measures the first update, not the end of input lock. Neither run met 55 fps. Check the release transcript for subsequent samples.
