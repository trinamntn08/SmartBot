# Behavior-preserving SmartBot refactor

Status: in progress.

## Outcome

Give SmartBot's shell, feature UI, offline asset inventory, and platform request handling clear ownership. Preserve the shipped browser and Android routes, feature behavior, data contracts, and offline upgrade path. Establish repeatable checks before changing those boundaries and use measurements to select performance work.

## Steps and ownership

One integration owner coordinates independent Listen, CSS, Python, and Android changes. Keep mechanical moves, cleanup, and measured optimization in separate commits.

1. Verify live main, all remote branches, and the current PDF-reader handoff. Seed older app data and collect baseline behavior and timings.
2. Move shared HTML escaping out of News.
3. Check local entry-point assets against the service-worker inventory.
4. Extract route resolution and consolidate the active view's cleanup.
5. Optimize a measured hot path and rerun timing and behavior checks.
6. Extract the shared Listen header, Assistant styles, Python Markets responses, and Android asset router in independent steps.
7. Remove any confirmed unused wrapper, reconcile the architecture documentation, and verify the final browser and Android upgrade paths.

## Verification

Use the check groups in [Development](../../README.md#development). Verify fresh browser boot, same-origin cache upgrade with an old tab open, and offline reopen. Use synthetic routine, book, news, preference, watchlist, and podcast data. Check route hashes, focus, cancellation, and playback across navigation. Build the APK from verified main, compare its bundled assets and signing certificate to the baseline, and test a same-signed in-place update on a device when available.

For timing comparisons, use the same viewport, Chromium version, profile data, and offline or controlled network mode. Report medians after warmup and keep app work separate from provider latency. A speedup must be repeatable and preserve the same behavior. Roll back a failing browser slice with its matching worker/assets. Roll back Android code using a same-signed installable update to retain app data.

## Step records

- November 28, 2026, baseline `30ea3e0`. Live main included the original-PDF reader and the Markets changes from the divergent remote work branch. The web suite passed 34 tests, Python passed 15 with Windows-only DPAPI skipped, and the podcast service passed eight. Android assemble and lint passed and the baseline APK passed signature and ZIP alignment checks. Chromium 156 at 390×844 seeded a routine, text book, and watchlist fixture and reopened the reader and app offline. Warm offline Workspace reload measured a median of 80.9 ms across 15 samples after three warmups, with a 73.0–91.1 ms sample range.
- November 28, 2026, shared HTML escaping. News, Today, Radio, and the app shell use the same dependency-free helper. It is in the precache list. The 35 web tests, helper syntax check, and diff checks passed. Published upgrade and APK asset checks are part of final verification.

- November 28, 2026, offline asset check. The web test runs the real install handler, validates precache paths, and follows local HTML, CSS, and JS entry references. It checks the PDF worker and data files explicitly. All 36 web tests and diff checks passed.

- November 28, 2026, route resolution. The shell now consumes a route descriptor. New cases cover saved and malformed stories, valid and unsafe book IDs, Workspace fallback and editing, and remembered Listen routing. All 39 web tests and diff checks passed. The first published browser slice also passed same-origin refresh with an old tab open, followed by offline reopening.

- November 28, 2026, active screen cleanup. Replaced seven parallel cleanup slots with one disposer. It is cleared before invocation, leaving application-wide players under the shell. All 39 web tests, app syntax, and diff checks passed.

- November 28, 2026, calendar formatting. Reused the last date formatter, while still resolving the current device timezone for each default-zone call. In Chromium 156, nine alternating 1,000-call samples with warmup measured medians of 136.7 → 71.8 ms for the default zone and 60.6 → 12.5 ms for an explicit zone. This isolates date work, not total launch. Tests cover alternating zones, midnight, and an invalid zone. All 40 web tests and diff checks passed.

- November 28, 2026, Listen header. Music, Radio and Podcasts share the header and the tab-preference contract. Tab URLs, the Android notification alias, and storage behavior are covered. All 41 web and eight podcast-service tests and diff checks passed.

- November 28, 2026, Assistant CSS. Moved Assistant rules into a linked and precached stylesheet in the same cascade position. All 41 web tests and diff checks passed. Chromium computed styles and layout matched the baseline across 40 static fixture cases covering viewport, color mode, forced colors, and launcher and composer states.

- November 28, 2026, Python Markets responses. Moved parameter parsing and response assembly into market_response.py. PreviewHandler retains request checks and HTTP writing. The archive test covers duplicate parameters, origin checks, content/range headers, and upstream errors. Fifteen Python tests passed with the Windows-only DPAPI test skipped. Diff checks passed.

- November 28, 2026, Android request router. Both WebView and service-worker interceptors now use AppAssetRouter. MainActivity retains navigation, file picking, and bridges. Moved request logic, app origin, and asset paths were checked against the baseline. Java 17 targeting compilation with warnings treated as errors and diff checks passed. The APK, lint, and runtime checks follow on the published checkout.

- November 28, 2026, cleanup. Removed the unused resumeBookRoute wrapper after a fresh caller search and kept the last-opened book behavior. Expanded the asset test to cover quoted CSS imports. All 41 web tests and diff checks passed.

## Handoff

Continue with the offline asset check and route split. Keep the original-PDF phone and live playback checks visible until device evidence is available.
