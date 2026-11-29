# SmartBot credential audit

Status: audit and fixes complete.

## Scope and approach

The November 29, 2026 audit started on GitHub `main` at `54fe063`. It fetched the sole configured remote, checked all 49 live branch tips and both pull request heads, and reviewed the current handoff. Both pull requests were closed. The two commits outside `main` on `origin/work` changed market chart timeframes and were unrelated to credential handling.

The scan reported rule, location, and counts without credential values. It covered Git refs, reflogs and remaining unreachable objects, worktree environment files and generated output, bundled JavaScript and available source maps, Android resources and BuildConfig, local APK entries, five retained Actions log archives, and four retained GitHub APK artifacts. All five log archives and all four artifacts were readable. The `origin` repository is public.

The browser YouTube setup sends a same-origin POST to the loopback preview and stores its key with Windows DPAPI outside the web root. Assistant and market adapters read environment keys on the server. The hosted podcast service reads provider credentials on the service host. Drive OAuth and the original signing keystore are referenced through repository Actions secrets. SmartBot has no general backup export, and book export handles book content only.

## Confirmed exposure paths and fixes

| Credential type and location | Exposure and impact | Fix |
| --- | --- | --- |
| YouTube Data API key in `youtube-search.xml`, first written in `c5c1a94` and still read by `YouTubeSearch.java` on `54fe063` | Keys entered in older Android builds survived upgrades in plaintext. Anyone with a copy of that app data could read the key and spend its YouTube quota. | The app migrates the key with Android Keystore AES-GCM on launch, removes the plaintext after writing the ciphertext, and explicitly excludes the preferences from backups and device transfer. |
| Service credentials passed through `android/app/build.gradle` or the Windows Gradle wrapper | Endpoint settings were placed in BuildConfig before runtime validation, exposing any pasted key or authenticated URL to APK recipients. With the Windows `DEBUG` environment switch set, the wrapper also echoed its arguments. | Gradle accepts public HTTPS origins without user info, paths, queries, or fragments. Invalid settings produce a message naming the setting. The Windows wrapper disables command echo. |
| Local credential files under `web/`, `scripts/preview.py` and `android/app/build.gradle` | The static handler and Android asset merger could serve or bundle local environment files, generated configuration, maps, or keys placed in the web tree. | The preview allowlists indexed public files, refuses directory listings and symbolic links, and fingerprints the public files for the service worker. The Android asset task stages the same indexed paths. |
| Credentials in preview request targets, `scripts/preview.py` | The default HTTP handler recorded query strings and could echo malformed request lines in both errors and logs. | Preview access logs contain status and size. Error responses use standard messages. |
| Passwords, API keys, and OAuth tokens in podcast RSS URLs, `web/podcast-provider.js` | A configured hosted service received the pasted URL in the POST body. This exposed credentials in the URL's user info or named authentication parameters. | The client rejects those fields before requesting a feed and normalizes the remaining public URLs. The service retains its own validation. |
| Drive OAuth credentials in provider diagnostics, `scripts/upload-apk.sh` | Raw rclone diagnostic text could reach local or Actions logs. A mock demonstrated the path through failed configuration, folder, upload, download, and metadata commands. | The script drops raw diagnostics and inherited auth dump settings and names the failed operation. Remote folder checks, immutable upload, checksum verification and file-link output are retained. |

No live API key, OAuth token, signing private key, service-account credential, or password was confirmed in the scanned Git, CI logs, or readable APKs. The local scan included 20 readable APK paths, including an archived Drive 0.3.5 copy, and one incomplete duplicate download. The vendored PDF credential-related string is a password error message. The OAuth-like match in an unreachable design blob occurs inside a Base64 image. Public service origins, the Drive folder ID, and APK signing certificate digests identify resources. Test credentials are fixtures. The local Android debug keystore and Windows DPAPI preview key file are held outside the project. The configured live deployment secrets, existing user browser profiles, device backups and production provider logs were outside the available evidence.

## Step records

November 29, 2026. Applied and retested the six paths above. All 42 web tests, 20 Python tests, and eight podcast-service tests passed. Android Java compilation and lint succeeded with zero errors and eight warnings. Bash syntax and Actions workflow validation passed. Scratch credentials verified that blocked preview files and malformed requests reveal no credential, the worker skips API and unlisted files, credential-bearing feed URLs create no request, Gradle masks invalid settings, and all 272 public assets stage without local credential files. A mock rclone run verified success and five redacted failure paths without contacting Drive.

November 29, 2026. Follow-up tests covered API keys and OAuth access and refresh tokens in RSS query parameters. The client rejected the dummy parameters before issuing any request, and a public RSS link with a format parameter continued to work.

November 29, 2026. Verified published `main` at `7291cc9` from a clean checkout. Chromium installed the PWA, inspected all 259 cache entries for the dummy key and API requests, saved and removed a key through the DPAPI preview flow, and reopened offline. The Android build and lint passed with zero errors and seven warnings. All 272 packaged web files matched the checkout byte for byte. The APK signature, ZIP alignment, existing local signer, application ID and increased version code passed verification. The redacted rescan and injected dummy credentials found no exposure in build diagnostics or APK entries. On an isolated Android 15 emulator, an in-place APK update replaced a seeded plaintext YouTube preference with ciphertext, reported it as configured after a restart, and left no plaintext in logcat or a preferences backup file.

## Handoff

The emulator test used the local signer. Verification on a physical phone with a new Drive-signed build remains pending. If a legacy key was shared in an app-data copy, supplied in an Android endpoint setting, or captured in earlier logs, rotate that affected key after owner approval. An affected podcast password or Drive token requires the same action if it reached an untrusted recipient. The Drive workflow uses the existing signer to preserve in-place updates. History changes and live rotation require separate approval. GitHub Actions dispatch and Drive publication remain request-only.
