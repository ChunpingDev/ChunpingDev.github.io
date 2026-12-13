# Phase 17 tooling decisions

Survey date 12 December 2026. Started with [OpenAI's skills model](https://developers.openai.com/plugins/concepts/skills) and the [Anthropic skills repository](https://github.com/anthropics/skills). Inspected GitHub repository, license, activity and release metadata. Cutoff for adoption was before 5 December. Where no release was verified, the item was excluded. Stars are approximate snapshot counts, not quality scores. Versions below identify the screened release where available.

|Name|URL|Version or SHA|License|Purpose|Decision|Reason|
|---|---|---|---|---|---|---|
|Frontend design|[Anthropic](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design)|c82f95bc9d46711013adb11f692bcd915f559ce0|Apache 2.0 for this skill|Composition|Rejected|No qualifying release record|
|Impeccable|[pbakaus](https://github.com/pbakaus/impeccable)|engine-v0.1.46|Apache 2.0|Design critique, typesetting, color, UX|Rejected|12 Dec release|
|Humanizer|[blader](https://github.com/blader/humanizer/tree/v4.0.0)|4.0.0|MIT|Editing|Adopted|10 Nov release, 79k stars, 19 Nov push. Read the Markdown, retained the rules about specificity, repeated openings and unsupported claims for the store and cat copy. No executable component.|
|Squeezer|[pyjamads](https://github.com/pyjamads/Squeezer)|unversioned review|Apache 2.0|Game feel|Rejected|Unity, last push 2024, 48 stars|
|Motion|[Motion](https://github.com/motiondivision/motion)|no verified release|MIT|Motion|Rejected|Runtime dependency and no verified release date in the feed checked|
|SVGO|[SVG](https://github.com/svg/svgo)|4.1.0|MIT|SVG reduction|Rejected|Path IDs and pose groups matter here. Existing bundle has ample space.|
|ZzFX|[KilledByAPixel](https://github.com/KilledByAPixel/ZzFX)|1.3.0|MIT|SFX|Rejected|Duplicates the existing player synth|
|Color.js|[LeaVerou](https://github.com/LeaVerou/color.js)|0.7.1|MIT|Color and typography contrast|Rejected|Only need the sRGB luminance equation|
|axe-core|[Deque](https://github.com/dequelabs/axe-core)|4.14.1|MPL 2.0|Accessibility|Rejected|Outside the requested permissive shortlist. Check rendered pairs and keyboard interaction directly.|
|Pixelmatch|[Mapbox](https://github.com/mapbox/pixelmatch/tree/v8.0.0)|8.0.0|ISC|Visual regression|Adopted|6 Oct release, 7k stars, 24 Nov push. Read the unminified comparator and manifest. Only the pure comparator and license are vendored. Chrome decodes the PNGs.|
|Chrome DevTools MCP|[Google](https://github.com/ChromeDevTools/chrome-devtools-mcp)|1.16.0|Apache 2.0|Profiling|Rejected|9 Dec release and usage statistics. Use the existing Playwright CDP session.|

Both pins are under tools/vendor. No package installer, lifecycle hook, remote execution, telemetry, obfuscation or credentials. No CLI or transitive dependency installed. Neither module appears on the player source list. Humanizer is a reference only. Run `node tools/compare17.cjs` for paired image counts. A changed pixel count measures scope and says nothing about quality. Chrome, Edge, Playwright 1.62.1 and Node 24.22.3 are pre-existing test infrastructure. Release-age evidence for the adopted items is on the [Humanizer v4.0.0 release](https://github.com/blader/humanizer/releases/tag/v4.0.0) and [Pixelmatch v8.0.0 release](https://github.com/mapbox/pixelmatch/releases/tag/v8.0.0) pages.
