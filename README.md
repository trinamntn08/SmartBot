# SmartBot

SmartBot is a mobile-first personal workspace for books, news, questions, and daily routines. Today suggests a short plan you can edit to fit the 15–30 minutes you want to spend.

The app includes a book library with PDF-to-EPUB conversion, news in three languages, a daily reading routine, and an assistant for typed and spoken questions. See the [personal workspace plan](docs/plans/personal-workspace.md) for upcoming features.

Read the [product and development plan](docs/product-plan.md) for the screens, daily planning rules, architecture, and implementation milestones.

## Browser preview

Before each new preview or refresh, verify that a clean `main` checkout matches live GitHub `main` and includes the requested changes and their task record. [Preview verification steps](docs/codex-setup.md#verify-main-before-generating-a-preview)

The browser preview serves `web/` from the worktree that started it. Confirm that the server uses the verified worktree. Build a fresh Android preview from the same checkout. [Debug APK build](#development)

On Windows with Python 3 installed, run [preview.cmd](preview.cmd) after syncing and any build. It starts or reuses the local server and opens the refresh link in your default browser. Keep the server window open while you use SmartBot.

[Open or update the SmartBot preview](http://localhost:8000/refresh). Use this link on the computer running the preview whenever you want the latest version. It checks the current web files and activates the updated offline cache before opening the app. Other SmartBot tabs can stay open.

Restart the preview server if its Python code or configuration changes. In its server window, press Ctrl+C, then run `preview.cmd` again.

The web app needs an initial online load at a given address to cache its files for offline use. Update at the same address to keep local data. For an offline check, open the app after the worker has activated, disconnect, reload, and reopen a saved book.

## Read a book

Tap **+** beside **Books** to pick a PDF or text file. On Android, select **Drive** in the system file picker if it appears. In a browser, you can download a file from Drive first and then select it from your downloads.

- New PDFs open in the original page layout, including scanned pages and illustrations. Pinch with two fingers to zoom in or out, or use the magnifier to choose a level from 50% to 400%. Select **Fit page** in the magnifier menu to see the whole page. Select **Convert** to create an EPUB and read the text. After conversion, use **PDF** and **Text** in the reader toolbar to switch views.
- On Android, conversion uses offline optical character recognition (OCR) for Latin-script text on pages without selectable text. To convert a scanned book in a browser, run OCR first and import the resulting PDF. In the Books library, the **⋯** menu saves the original PDF or the converted EPUB.
- For a text file, use UTF-8 or UTF-16 with a byte order mark. Book imports have no fixed size limit in SmartBot. Very large files depend on available device memory and storage.

SmartBot shows your most recently opened book first. Tap its row to resume in your last-used mode at your saved place. Use **Previous** and **Next** below the page. On a phone, swipe left on the reading page for the next page or right for the previous page. Swipe right from the left edge to return to the previous SmartBot screen. Page turns work at any PDF zoom level. Drag up or down with one finger to scroll within a zoomed PDF, or drag with two fingers to pan in any direction. Conversion and reading work offline after import and the app’s initial load.

Select **SmartBot** in the top bar to return to the homepage. Select the three-dot button for more sections and Settings.

## News

Open **Settings → News** in the browser or Android app to choose any combination of English, Français, and Tiếng Việt. Select interests there to build a **Saved interests** edition. Changes save automatically on this device.

Open **News** and select **All** or a section such as **Business** or **Sports**. The three-dot button after **Science** opens **Saved interests** and other sections such as **AI** and **Open source**. **All** pulls headlines from every topic in your selected languages. The last section you choose opens again next time. Scroll to the end to load the next ten headlines while more are available. The star in the News header opens all your saved articles.

News marks the feed **For you** after you open an article. Recent reading activity helps it rank related, unread stories within your language and topic choices. Turn **Personalize headlines** off in **Settings → News** to use the freshness-based feed, or use **Reset recommendations** to clear what News learned. Reading activity stays on this device.

News draws on free-to-read sources from the US, France, and Vietnam. French coverage includes LinuxFr.org community posts, ActuIA, and La French Tech. English sources include Hacker News, Show HN, Y Combinator, GitHub Blog, and Viet Nam News’ BizHub. Dân trí supplies Vietnamese tech and business headlines. Star a headline to keep it available offline. [News source verification](docs/product-plan.md#verify-news-sources)

NASA releases open as text, with a source link in the byline. Starred articles keep their downloaded text on this device, independently of the eight-story recent cache. Previously saved Canada.ca releases remain in Saved. Loading new articles needs internet. Reading saved text works offline.

Tap a Tuổi Trẻ headline to open the publisher’s full article with its original photos. Use Back to return to your list. The star beside the headline keeps the RSS summary on your device for offline reading. Live Vietnamese feeds use the Python preview or the Android APK. [Tuổi Trẻ RSS channels and terms](https://tuoitre.vn/rss.htm)

## Markets

Open **Workspace → Markets** to see your watchlist with the last available price and change from the prior close. Tap a row to open its chart. Swipe right from the left edge, or use Android or browser Back, to return to the watchlist. Use **Add symbol** to find U.S. stocks and ETFs, Vietnamese listings, selected Euronext stocks and indices, or USD crypto pairs such as `ETH/USD`. Vietnamese names work with or without accents. Tap **Add** in the search results to save a symbol. Tap **Remove** in its chart to take it off the watchlist. The watchlist and downloaded prices stay on this device.

Press and hold a watchlist row, then drag it above or below another symbol. A translucent copy follows your finger or pointer, and the insertion line shows where the row will land. With a keyboard, focus a row and press **Alt+↑** or **Alt+↓**. The order stays saved on this device.

The watchlist starts with eight U.S. stocks and ETFs, **BTC/USD**, **VN-Index**, and **CAC 40**. Daily candles through November 24, 2026 ship for the U.S. starters and BTC/USD. The other listings need an internet connection for the first download and can use saved prices offline afterward. DNSE supplies Vietnamese stock candles in VND and VN-Index candles in points. Euronext supplies daily chart prices for selected listings in Paris, Amsterdam, Brussels, and Lisbon. Euronext stocks are shown in EUR, and indices are shown in points. The primary sources require no API key. [S&P 500 data archive](https://github.com/Johnbrick123/sp500-data) · [Bitstamp API](https://www.bitstamp.net/api/) · [BTC/USD archive](https://github.com/daniegitx1/btc-price-history) · [Coinbase history archive](https://github.com/akpasz/btc-data) · [DNSE](https://developers.dnse.com.vn/docs/dnse/market-data/) · [Euronext flagship indices](https://live.euronext.com/en/products/indices/flagship) · [Valeo](https://live.euronext.com/en/product/equities/FR0013176526-XPAR) · [Vietnamese company directory](https://github.com/youngsu-park-69/vietnam-stock-data/tree/40a3c8ebc86be44b98754e87ef845b3454a01ef7)

Switch between **Line** and **Candles** and choose a chart range. A candle shows the session’s open, high, low, and close. When a source only has closing prices, Markets shows the line with a notice. Tap or move across the chart to inspect a date, or focus the chart and use the arrow keys. **Price history table** lists the daily closes. Markets remembers the range and chart type, and SmartBot reopens the watchlist if Markets was the last screen. The watchlist displays saved prices while it checks for newer closes. If a chart refresh fails, Markets keeps the most recent prices and offers **Retry chart** and **Open on TradingView**.

Crypto rows and chart headers show the latest Bitstamp trade when available. The chart header also shows the trade time. Quotes refresh when you open or reload Markets, when you return to its browser tab, and every five minutes while the section is visible and online. The chart and price history table show completed daily prices. Saved closes are available offline.

To update the bundled prices, run `python3 scripts/build-market-snapshot.py /path/to/prices.parquet --bitcoin /path/to/btc_usd_daily.csv > web/assets/market-closes.json` with PyArrow installed. To refresh the searchable U.S. equities at the same time, add `--catalog /path/to/constituents.csv /path/to/nasdaq-listed.csv web/assets/market-catalog.json`. To rebuild the Vietnamese search directory, add `--vietnam-catalog /path/to/vietnam_companies.csv web/assets/market-vietnam-catalog.json`. Online U.S. equity updates use HTTP byte ranges and the bundled MIT-licensed hyparquet and fzstd readers. [Equities download](https://github.com/Johnbrick123/sp500-data/releases/download/data/prices.parquet) · [Bitcoin download](https://raw.githubusercontent.com/daniegitx1/btc-price-history/main/data/btc_usd_daily.csv) · [S&P 500 names](https://github.com/datasets/s-and-p-500-companies) · [Nasdaq names](https://github.com/datasets/nasdaq-listings) · [Vietnamese company names](https://raw.githubusercontent.com/youngsu-park-69/vietnam-stock-data/40a3c8ebc86be44b98754e87ef845b3454a01ef7/data/vietnam_companies.csv)

## Listen to music

Open **Workspace → Listen → Music** to browse **Recommended music** from Audius. Tap a track to play it in SmartBot or tap the magnifying glass to search by song or artist. The player stays open as you browse SmartBot. Streaming is free and ad-free, requires an internet connection, and works without an Audius account. **Change service** saves another provider for later visits. [Audius](https://audius.co/) · [Audius API terms](https://audius.co/legal/api-terms)

On Android, Audius keeps playing when you lock the screen or switch apps. Use Android’s media controls to pause, resume, or return to Music. In SmartBot, close the player to stop playback.

**Open Spotify** launches Spotify directly. To keep one playlist in SmartBot, expand **Add a Spotify playlist** and paste a playlist link from Spotify's web player. Select **Saved Spotify playlist** to open the player. It stays active when you switch SmartBot screens and shrinks outside Music. Close the player to stop it, or use **Change playlist** to replace or remove the playlist. Playback requires internet, and Spotify may offer previews based on your session and device.

Choose **YouTube Music**, then **Enable YouTube search**, to browse popular music videos in France, Vietnam, and the United States. Select a video from a row to play it in SmartBot, or tap the magnifying glass beside the Listen tabs to search by song or artist. The charts use the saved API key and have no account sign-in. Google gives each project 100 searches per day by default. [YouTube API quota](https://developers.google.com/youtube/data/determine_quota_cost)

1. Enable **YouTube Data API v3** in a Google Cloud project and create an API key restricted to that API. [Enable YouTube Data API](https://console.cloud.google.com/apis/library/youtube.googleapis.com) · [Create an API key](https://console.cloud.google.com/apis/credentials)
2. On Windows, open the browser preview and save the key once in **YouTube search setup**. The preview encrypts the key for your Windows account in `%LOCALAPPDATA%\SmartBot\youtube-api-key.dpapi` and loads it on later starts. To replace or remove it, open **Music settings → Manage YouTube key**. On other operating systems, set `SMARTBOT_YOUTUBE_API_KEY` in the preview environment before launching it. An environment key takes precedence when present.
3. Select any video from the charts or search results. The official player stays on screen as you move between sections and pauses when it scrolls out of view or SmartBot goes into the background. Use a standalone browser such as Chrome if VS Code's integrated browser shows a blank player. [VS Code playback issue](https://github.com/microsoft/vscode/issues/289795)

Android users can play the **Music picks** included in the APK with an internet connection. Live charts and in-app search use one deployment secret managed by the app owner. Without the live catalog, search opens results in YouTube Music. [Android music service setup](docs/plans/youtube-music.md#android-music-service)

## Listen to live radio

Open **Workspace → Listen → Radio** and tap **franceinfo**, **France Inter**, or **France Culture** to tune in. The player stays open when you move between SmartBot screens. Select the square stop icon to disconnect.

Use **Add a station** to save a name and a direct HTTPS audio stream URL on this device. Select the trash icon beside any station to remove it. **Restore default stations** brings back the built-in stations. The station list is available offline. Listening requires internet access and a stream format your browser or Android WebView can play.

## Listen to podcasts

Open **Workspace → Listen → Podcasts**. Use **Continue listening** to resume an episode, play the latest episode from a followed show, or open the suggested franceinfo show. Tap the magnifying glass to search by name in the Listen tab row. Use **Add by RSS** below the podcast list to open a public HTTPS feed.

Streaming uses the publisher’s audio and requires internet. SmartBot requires no listening subscription and inserts no ads. Publishers may include ads in their audio.

For a local preview, run these commands from the repository root with Node.js 22. Keep the podcast service running while using the regular browser preview.

```sh
npm --prefix podcast-service ci
npm --prefix podcast-service start
```

The local service searches Apple Podcasts without API credentials. Set `PODCAST_INDEX_KEY` and `PODCAST_INDEX_SECRET` in the service environment to use Podcast Index.

On Android, the default APK searches Apple Podcasts and opens public HTTPS feeds directly. Set `SMARTBOT_PODCAST_API` at build time to use a hosted catalog and feed service. [Hosted podcast service setup](docs/plans/podcast-listening.md#optional-hosted-service)

## Ask SmartBot

Tap the floating **Ask SmartBot** chat bubble, enter a search, and select the arrow or press Enter. Google Search is the default and opens results directly in your browser. On Android, results open in a browser tab over SmartBot. Tap outside the composer to close it. Drag the bubble or use the arrow keys while it has focus to move it.

Choose a provider under **Settings → Assistant**. SmartBot saves your choice on this device. Google Search works without an API key. To add GPT or Gemini to the browser preview, set a provider key in the preview server's environment and restart it.

| Provider | Server API key | Optional model override |
| --- | --- | --- |
| GPT (OpenAI) | `SMARTBOT_OPENAI_API_KEY` or `OPENAI_API_KEY` | `SMARTBOT_OPENAI_MODEL` defaults to `gpt-4o-mini`. `SMARTBOT_OPENAI_TRANSCRIPTION_MODEL` defaults to `gpt-4o-mini-transcribe`. |
| Gemini | `SMARTBOT_GEMINI_API_KEY` or `GEMINI_API_KEY` | `SMARTBOT_GEMINI_MODEL` defaults to `gemini-2.5-flash`. Use an audio-capable model for voice. |

With GPT or Gemini selected, use Shift+Enter for a new line. To ask by voice, select the microphone, allow access, then select stop to transcribe. You can edit the transcript before sending. Use **Read aloud** if your browser provides speech synthesis. The chat lasts for the current page session. The chosen provider receives the recording for transcription and recent conversation turns when you send a question.

GPT and Gemini require the Python preview server and outbound HTTPS to `api.openai.com` or `generativelanguage.googleapis.com`. The preview listens on loopback for personal use. In a restricted cloud environment, allow the hostname for the provider you choose.

## Install on Android

1. On a phone running Android 8.0 or newer, download the latest verified APK from the SmartBot folder. New APK filenames contain the UTC build date and time, and the same version appears at the bottom of **Settings**. [SmartBot APK folder](https://drive.google.com/drive/folders/1fsFrBfhXqu2BNwO7lFyNC0tZbvt5eqeg)
2. Open the APK from Downloads and tap **Install** or **Update**. If Android prompts for permission, allow **Install unknown apps** for the app that opened the file, then return to the installer. [Android installation help](https://support.google.com/pixelphone/answer/7391672)
3. Open **SmartBot** from the launcher. To check offline use, download or copy a `.txt` book to the phone, turn on airplane mode, import the book in **Books**, then advance a page and reopen SmartBot to check that it resumes there.

Install updates over the existing app to keep local books and progress. Android requires the same signing certificate and a build code at least as high as the installed one. If the installer reports a package conflict, keep SmartBot installed and use an APK signed with the same key as your current installation. Windows development builds and the published Drive build use different keys. For an upgrade check, open a saved book before the update, install the new APK over the current app, then reopen the same book in airplane mode.

## Development

Verify the preview source, then run this from the repository root with Python 3 to serve the preview without opening a browser automatically. [Preview verification steps](docs/codex-setup.md#verify-main-before-generating-a-preview)

```sh
python3 scripts/preview.py --no-browser
```

The preview and the Android build take public assets from the Git index under `web/`. Add new public files to the index before testing them. Keep provider secrets in the preview environment or the hosted service's secret settings.

Run the web, preview API, and podcast-service suites from the repository root. The service uses Node.js 22. The web suite includes the offline asset inventory, route handling, and planner behavior.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
npm --prefix podcast-service ci
npm --prefix podcast-service test
```

Verify the preview source before rebuilding the Android debug APK for preview. Use a JDK 17 or 21 and install Android SDK Platform 35 and Build Tools 35.0.0. Point `JAVA_HOME` to the JDK and `ANDROID_HOME` to the SDK for the build shell. Run the wrapper from the repository root on Windows. [Preview verification steps](docs/codex-setup.md#verify-main-before-generating-a-preview)

```powershell
.\android\gradlew.bat -p android :app:assembleDebug :app:lintDebug
```

Open `android/` as a project if you prefer Android Studio. For a build with signature and alignment verification, run `bash scripts/build-apk.sh --build-only`. See [Architecture](docs/product-plan.md#architecture) for module ownership, provider entry points, and storage. The [Android APK plan](docs/plans/android-apk-preview.md) records the packaging and checks.

### Build an APK in GitHub Actions

Start **Build SmartBot APK** manually from `main`. The workflow builds and signs the APK, saves it under **Artifacts**, and publishes it to the SmartBot Google Drive folder. The run summary gives the direct Drive link after verification. Clear **Upload the verified APK to the SmartBot Google Drive folder** for an artifact-only run. [Workflow setup](docs/codex-setup.md#build-the-smartbot-apk-in-github-actions) · [Build SmartBot APK workflow](https://github.com/trinamntn08/SmartBot/actions/workflows/android-apk.yml)

### Build and upload an APK on request

In Codex, ask **Build the SmartBot APK** to start GitHub Actions and get the verified file link in `ggdrive`, the dedicated SmartBot Google Drive folder. For an explicitly local build and upload, use the repository root in Bash on Linux, macOS, or WSL. [APK runbook](docs/codex-setup.md#build-and-upload-the-smartbot-apk-on-request) · [SmartBot APK folder](https://drive.google.com/drive/folders/1fsFrBfhXqu2BNwO7lFyNC0tZbvt5eqeg)

1. Install a JDK 17 or 21, Android SDK Platform 35, Build Tools 35.0.0, Python 3, and rclone. Set `JAVA_HOME` and `ANDROID_HOME` to the installed directories. Build from a checkout with the full Git history. Set `ANDROID_USER_HOME` to the directory containing the original Drive `debug.keystore` to sign an update for Drive installs.
2. In Codex Cloud, use the [SmartBot Drive environment variables](docs/codex-setup.md#connect-the-smartbot-apk-folder-in-google-drive). For a standalone Bash build, create the `smartbot-drive` remote with `rclone config`. Choose the `drive` scope and use an account that can add files to the folder. Keep the rclone configuration and keystore outside the repository.
3. Verify the clean checkout against live GitHub `main`, then run the script. [Preview verification steps](docs/codex-setup.md#verify-main-before-generating-a-preview)

```bash
bash scripts/build-apk.sh
```

The script generates a version from the UTC build time, runs Gradle build and lint, and verifies the APK's signing certificate, package ID, version, and ZIP alignment. GitHub Actions and Drive use the filename `smartbot_v0.YYMMDD.HHMMSSmmm.apk`. The script prints the direct Drive file link after checking the uploaded bytes.

For a verified APK without a Drive upload, run `bash scripts/build-apk.sh --build-only`. The named APK is saved in `android/app/build/outputs/apk/debug/`. To choose another directory, pass it after `--build-only`. The native Windows Gradle command above is for development builds. GitHub Actions also produces the verified, versioned APK.

- See [current status](docs/status.md) and the [first web implementation plan](docs/plans/first-web-slice.md) for what works and the next milestone.
- See the [Codex setup guide](docs/codex-setup.md) and [AGENTS.md](AGENTS.md) for project roles and working instructions.
- The [documentation index](docs/README.md) links to all current guides.
