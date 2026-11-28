# Offline assets in the browser and Android

Accepted November 28, 2026.

## Context

SmartBot serves the same web files through a local preview, a static host, and an Android WebView. Users reopen books and routines offline and expect their local data to survive updates.

## Decision and alternatives

Keep the browser's explicit service-worker precache inventory and the APK's bundled asset path. The preview fingerprints the web tree and waits for worker activation through `/refresh`. Static hosts use the fallback version in `web/sw.js`. Android answers the worker URL with a no-op script and serves assets from its existing WebView origin. The app keeps the same client-side storage contracts in each runtime.

A shared cache policy would require APK updates to manage previously cached assets as well as the bundled files. Generating the browser inventory would add a build step for static hosting. The offline asset test checks the production inventory against local entry-point references and PDF data.

## Consequences

Add each new offline module, stylesheet, or runtime resource to the worker inventory and advance the static-host version when web behavior changes. Test a same-origin browser upgrade, including an older open tab, and verify packaged web bytes and a same-signed Android update. Keep asset delivery and database migration independently reviewable. See the [refactor record](../plans/refactor.md) for verification results.
