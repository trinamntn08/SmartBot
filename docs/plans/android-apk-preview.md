# Android APK preview

Implementation completed November 22, 2026. Physical phone verification is pending.

## Outcome

Install the SmartBot debug APK on an Android phone to test the [reading workflow](first-web-slice.md). The APK includes the same HTML, CSS, planner, and repository as the browser app and opens without a web server or internet access. Plans and progress are stored inside the Android app. The Android app and browser each have their own data.

## Steps and ownership

1. Build the Android host and verify the APK in the `android-apk-preview` worktree. The Android agent owns `android/` and this record.
2. Integrate the Android host and add browser and phone preview instructions. The primary agent owns the shared web app, repository integration, and README and status updates.

## Architecture decision

The phone preview uses one Android activity with WebView and `WebViewAssetLoader`. The library serves packaged assets under an app-local HTTPS origin so the browser modules and IndexedDB can run together. That origin stays the same across APK updates. The Android host serves an empty service worker script so every update uses the newly bundled files. The browser build still uses its existing service worker. [Android in-app content guide](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)

The package ID is `io.github.trinamntn08.smartbot`. It targets Android 15 and supports Android 8.0 or later with a current Android System WebView. The Android host gives the web content room for system bars, cutouts, and the keyboard on Android 15 and later.

## Build and install

For the current workflow, see the [build and Drive setup](../../README.md#build-and-upload-an-apk-on-request) and [phone installation steps](../../README.md#install-on-android).

Use a JDK 17 or 21 and an Android SDK with Platform 35 and Build Tools 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME` for the build shell. The Gradle wrapper selects Gradle 8.14.3.

```powershell
cd android
.\gradlew.bat :app:assembleDebug :app:lintDebug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk` relative to the repository root. Transfer it to the phone and open it with the package installer. A connected device with USB debugging enabled can also use `adb install -r app/build/outputs/apk/debug/app-debug.apk` from `android/`.

## Verification

- Gradle `:app:assembleDebug :app:lintDebug` passed with zero lint errors and eight warnings. The warnings cover available Gradle, Android plugin, compile and target SDK, and WebKit version updates, the API 33 back attribute, Android 12 backup rules, and the missing launcher icon resource.
- `apksigner` verified the Android debug certificate and v2 APK signature. `zipalign -c 4` passed. `aapt` confirmed the package and launcher activity, minimum API 26, target API 35, and absence of network permissions. All six APK web files matched their source bytes, and all four planner tests passed.
- The build machine had no connected device or configured emulator. On a phone, launch SmartBot in airplane mode, set up a reading plan, start and finish a session, and confirm that its page and history survive closing and reopening the app.

## Step record

The Android preview was implemented and verified on `android-apk-preview` on November 22, 2026. The release build and launcher widget remain future work.

November 28, 2026. Added an [on-request build and Drive upload command](../../README.md#build-and-upload-an-apk-on-request). The command checks the live source revision, runs Gradle build and lint, and verifies signing and alignment before copying the commit-named APK. Shell syntax and argument checks passed.

November 28, 2026. Ran the build and Drive workflow from published `main` at `8b0bae4` for SmartBot 0.3.5. The Gradle build passed with zero lint errors and ten warnings. ZIP alignment passed, the signature matched the previous workspace APK, and all 266 bundled web files matched the checkout. Drive reported the same checksum as the local APK. All 34 web and eight podcast service tests passed. The Python suite passed with one Windows-only check skipped. The README now covers Drive authorization, the build toolchain, and installing updates with the original signing key. Physical Android testing remains pending. [Uploaded APK](https://drive.google.com/file/d/1hgiV-DhGF18SBLKO_5I9BZK3qzLWqhy9/view)

November 28, 2026. Documented [Windows authorization and Cloud environment variables](../codex-setup.md#connect-the-smartbot-apk-folder-in-google-drive). The APK helper selects `smartbot_drive:` when its Cloud type variable is set and also supports `smartbot-drive:` from a saved rclone config. Shell syntax and eight focused Node tests passed. The read-only Cloud check exited with code 0 and returned zero visible entries.

November 28, 2026. Linked the [on-request APK runbook](../codex-setup.md#build-and-upload-the-smartbot-apk-on-request) from the README and Codex instructions. It covers live source selection, signing checks, Drive read-back, and direct file links. Runbook links and Bash snippet syntax passed. No new build or upload was needed for this documentation change.

November 29, 2026. Defined `ggdrive` as the dedicated SmartBot folder in the Codex instructions and APK runbook. The upload helper requires the configured SmartBot Google Drive remote in Codex Cloud and pins the same folder ID for the access check and upload. Bash syntax, documentation link checks, and seven simulated command-path checks passed. Google Drive rate-limited the read-only live check. No APK was uploaded for this change.

November 29, 2026. Investigated failed updates over the published Drive APK. The downloaded 0.3.5 APK and the local 0.3.5 APK have the same application ID and version code 8 but different signing certificates. Android 15 reproduced `INSTALL_FAILED_UPDATE_INCOMPATIBLE` when installing the Windows APK over the Drive build. It also reproduced `INSTALL_FAILED_VERSION_DOWNGRADE` when installing the same-key 0.3.4 APK over the Windows 0.3.5 APK. SmartBot 0.3.6 now derives its numeric build code from Git's first-parent history. The Drive workflow checks the APK's original Drive certificate, package ID, version, and ZIP alignment and names uploads with the version and build code. The 41 web, 19 Python, and eight podcast-service tests, Bash syntax, and Gradle manifest and asset checks passed. The verifier rejected the actual wrong-signer APK and an older APK with the correct signer. An in-place update for Drive installs requires the original Drive private key, which was unavailable on the Windows build machine. No replacement APK was uploaded.

The Windows test APK built from published `3dcb7fa` reported version 0.3.6 and build code 166. Gradle assemble and lint, APK signature verification, and ZIP alignment passed. An Android 15 emulator updated the Windows 0.3.5 APK in place while SmartBot was open. The same imported book reopened on its saved page and Settings displayed 0.3.6. The distribution verifier rejected the Windows signer as expected. Drive-signed and physical phone updates remain unverified.

November 29, 2026. Added the manual **Build SmartBot APK** GitHub Actions workflow for `main`. It uses the original Drive keystore from a repository Actions secret, runs the existing build and verification script, and publishes the verified `.apk` as a run artifact. Actionlint and Bash syntax passed. Simulated job steps covered missing and malformed secrets, failed verification, temporary key cleanup, and successful artifact staging. An end-to-end signed build is pending the original Drive keystore. [GitHub Actions setup](../codex-setup.md#build-the-smartbot-apk-in-github-actions)

GitHub registered the workflow and accepted a manual run from `main`. The runner reported the missing `SMARTBOT_DRIVE_KEYSTORE_BASE64` secret and published zero artifacts. [Live verification run](https://github.com/trinamntn08/SmartBot/actions/runs/46249264607)

November 29, 2026. Configured the repository Actions secret with the original Drive signing key and ran the workflow successfully from published `main` at `8fc551c`. The downloaded APK reported SmartBot 0.3.6, build code 169, and matched GitHub's size and SHA-256. Its signing certificate matched the published Drive APK, ZIP alignment passed, and all 272 bundled web files matched the published source. On an Android 15 emulator, the APK updated the Drive 0.3.5 installation in place while SmartBot was open. An imported book reopened on the same page in airplane mode, and Settings displayed 0.3.6. Physical phone testing remains pending. [Signed build](https://github.com/trinamntn08/SmartBot/actions/runs/46251087178) · [Verified APK](https://github.com/trinamntn08/SmartBot/actions/runs/46251087178/artifacts/15306117675)

November 29, 2026. Each distribution build generates a UTC timestamp version and packages it as `smartbot_v0.YYMMDD.HHMMSSmmm.apk` through the shared build script. Android Settings reads the package version offline. The numeric Android build code continues to follow Git history. All 41 web and 20 Python tests, actionlint, Bash syntax, and diff checks passed. The generated Android manifest and BuildConfig agreed on the test version. Local packaging fixtures produced distinct names for two builds of the same commit and verified the Drive destination and name. Live signing and Android Settings checks follow publication.

Two GitHub runs from published `9a9a5a2` signed and uploaded `smartbot_v0.261129.102727167.apk` and `smartbot_v0.261129.102731134.apk`. The newer download matched its published SHA-256 and the original Drive signing certificate. The Android manifest and offline Settings both reported `0.261129.102731134`. An in-place Android 15 emulator update from 0.3.6 reopened the existing book on its saved page. Physical phone testing remains pending. [Earlier run](https://github.com/trinamntn08/SmartBot/actions/runs/46252399548) · [Newer APK](https://github.com/trinamntn08/SmartBot/actions/runs/46252397672/artifacts/15306108435)

November 29, 2026. Kept the APK workflow manual and made publishing to the dedicated SmartBot Drive folder the default for requested builds. The workflow preserves the signed GitHub artifact, checks the uploaded bytes, and prints the verified file link. The runbook covers the artifact-only option and the one-time Drive secret. Actionlint, Bash syntax, Markdown links, all 20 Python tests, and 10 simulated publish paths passed. The live Actions secret list included the signing key. The Drive token and the first requested end-to-end upload are pending. [GitHub Actions setup](../codex-setup.md#build-the-smartbot-apk-in-github-actions)

November 29, 2026. Configured the repository Drive token and manually dispatched the workflow from verified `main` at `0aac09c` with the default upload option. Gradle build, lint, package and version checks, signing certificate verification, and ZIP alignment passed. GitHub stored `smartbot_v0.261129.141820363.apk` as an artifact. The workflow uploaded the same file to the dedicated SmartBot Drive folder, verified its SHA-256 by reading it back, and returned the direct file link. Phone installation verification remains pending. [Successful run](https://github.com/trinamntn08/SmartBot/actions/runs/46272074832) · [GitHub artifact](https://github.com/trinamntn08/SmartBot/actions/runs/46272074832/artifacts/15314238780)
