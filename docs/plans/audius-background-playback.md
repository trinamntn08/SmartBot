# Audius background playback

## Outcome

Audius continues streaming when Android sends SmartBot to the background or locks the screen. Android media controls show the track and return to Listen → Music. SmartBot can pause, resume, seek, or stop the track, and starting another audio source stops Audius. [Music requirements](../product-plan.md)

## Steps

1. Connect the Audius player to the Android Media3 service and preserve podcast resume data, playback speed, and activity reporting.
2. Verify browser playback and Android controls, including background playback, source switching, and reopening the app.
3. Build the signed APK from published `main` and verify the upload to the SmartBot Drive folder.

## Verification

Run the web and Python suites, Android Java compilation and lint, and the published build checks. Use an Android emulator or phone to verify lock-screen and app-switch playback and the media notification. Browser testing covers the HTML audio player.

## Step records

The Android bridge and Media3 foreground service accept public Audius track IDs and provide track state to the in-app controls. The service keeps music out of podcast progress and activity records. The browser continues to use HTML audio.

All 52 web and 20 Python tests passed. Android debug Java compilation and lint passed with JDK 21. Lint reported zero errors and eight warnings. Chrome verified full-length playback, search, source switching, reload, and offline recovery.

The Android emulator showed that the WebView blocks direct Audius catalog requests under the app's external-resource policy. The Android asset router now serves the recommendations and search routes through a provider restricted to the public Audius API. All 53 web tests and Android lint passed with the routing change.

An API 35 Android emulator played a live recommended track. Media position advanced while Android Settings was foregrounded and while the device was asleep. Android media actions paused and resumed playback. In-app resume, stop, seek, search, and the handoff to Radio passed. Audius playback left native podcast history empty. A physical phone check remains open.

GitHub Actions built the signed `smartbot_v0.261205.152058032.apk` from `fd346e2` and verified that the file uploaded to the SmartBot Drive folder matched the build by SHA-256. [Build and upload run](https://github.com/trinamntn08/SmartBot/actions/runs/47535670314)
