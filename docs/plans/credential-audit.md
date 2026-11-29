# SmartBot credential audit

Status: fixes verified locally. Clean-checkout packaging and Android upgrade checks follow publication.

## Scope and approach

The November 29, 2026 audit started on GitHub `main` at `54fe063`. It fetched the sole configured remote, checked all 49 live branch tips and both pull request heads, and reviewed the current handoff. Both pull requests were closed. The two commits outside `main` on `origin/work` changed market chart timeframes and were unrelated to credential handling.

The scan reported rule, location, and counts without credential values. It covered Git refs, reflogs and remaining unreachable objects, worktree environment files and generated output, bundled JavaScript and available source maps, Android resources and BuildConfig, local APK entries, five retained Actions log archives, and four retained GitHub APK artifacts. All five log archives and all four artifacts were readable. The `origin` repository is public.

## Confirmed exposure paths and fixes

| Credential type and location | Exposure and impact | Fix |
| --- | --- | --- |
| YouTube Data API key in `youtube-search.xml`, first written in `c5c1a94` and still read by `YouTubeSearch.java` on `54fe063` | Keys entered in older Android builds survived upgrades in plaintext. Anyone with a copy of that app data could read the key and spend its YouTube quota. | The app migrates the key with Android Keystore AES-GCM on launch, removes the plaintext after writing the ciphertext, and explicitly excludes the preferences from backups and device transfer. |
| Service credentials passed through `android/app/build.gradle` or the Windows Gradle wrapper | Endpoint settings were placed in BuildConfig before runtime validation, exposing any pasted key or authenticated URL to APK recipients. With the Windows `DEBUG` environment switch set, the wrapper also echoed its arguments. | Gradle accepts public HTTPS origins without user info, paths, queries, or fragments. Invalid settings produce a message naming the setting. The Windows wrapper disables command echo. |
| Local credential files under `web/`, `scripts/preview.py` and `android/app/build.gradle` | The static handler and Android asset merger could serve or bundle local environment files, generated configuration, maps, or keys placed in the web tree. | The preview allowlists indexed public files, refuses directory listings and symbolic links, and fingerprints the public files for the service worker. The Android asset task stages the same indexed paths. |
| Credentials in preview request targets, `scripts/preview.py` | The default HTTP handler recorded query strings and could echo malformed request lines in both errors and logs. | Preview access logs contain status and size. Error responses use standard messages. |
| Passwords, API keys, and OAuth tokens in podcast RSS URLs, `web/podcast-provider.js` | A configured hosted service received the pasted URL in the POST body. This exposed credentials in the URL's user info or named authentication parameters. | The client rejects those fields before requesting a feed and normalizes the remaining public URLs. The service retains its own validation. |
| Drive OAuth credentials in provider diagnostics, `scripts/upload-apk.sh` | Raw rclone diagnostic text could reach local or Actions logs. A mock demonstrated the path through failed configuration, folder, upload, download, and metadata commands. | The script drops raw diagnostics and inherited auth dump settings and names the failed operation. Remote folder checks, immutable upload, checksum verification and file-link output are retained. |

No live API key, OAuth token, signing private key, service-account credential, or password was confirmed in the scanned Git, CI logs, or preserved GitHub APKs. The vendored PDF credential-related string is a password error message. The OAuth-like match in an unreachable design blob occurs inside a Base64 image. Public service origins, the Drive folder ID, and APK signing certificate digests identify resources. Test credentials are fixtures. The local Android debug keystore and Windows DPAPI preview key file are held outside the project. The configured live deployment secrets, user browser profiles, device backups and production provider logs were outside the available evidence.

## Step records

November 29, 2026. Applied and retested the six paths above. All 42 web tests, 20 Python tests, and eight podcast-service tests passed. Android Java compilation and lint succeeded with zero errors and eight warnings. Bash syntax and Actions workflow validation passed. Scratch credentials verified that blocked preview files and malformed requests reveal no credential, the worker skips API and unlisted files, credential-bearing feed URLs create no request, Gradle masks invalid settings, and all 272 public assets stage without local credential files. A mock rclone run verified success and five redacted failure paths without contacting Drive.

November 29, 2026. Follow-up tests covered API keys and OAuth access and refresh tokens in RSS query parameters. The client rejected the dummy parameters before issuing any request, and a public RSS link with a format parameter continued to work.

## Handoff

Verify a local APK and the Android migration from a clean checkout of published `main`. If a legacy key was shared in an app-data copy, supplied in an Android endpoint setting, or captured in earlier logs, rotate that affected key after owner approval. An affected podcast password or Drive token requires the same action if it reached an untrusted recipient. Keep the existing Android signing key for compatible upgrades. History changes and live rotation require separate approval. GitHub Actions dispatch and Drive publication remain request-only.
