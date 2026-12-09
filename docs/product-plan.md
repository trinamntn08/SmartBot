# SmartBot product and development plan

SmartBot is a personal, mobile-first workspace for reading books and news, asking questions, and keeping up with the activities you care about. Open a book or the assistant directly when you need it. Today suggests an editable 15–30 minute routine for the times you want a plan.

## First release

Build a mobile-first web app for your own phone. The [first web slice](plans/first-web-slice.md) implements reading sessions and progress with a minimal interface. The [personal workspace plan](plans/personal-workspace.md) adds an in-app reader, a GPT assistant with text and voice input, and news. Keep the daily plan and the standalone tools available side by side.

| Activity | Default | What you do |
| --- | --- | --- |
| Read news | 5 minutes | Browse fresh headlines and read an article in SmartBot when the source permits that use. Open the publisher's page for other articles. |
| Read a book | 10 minutes | Resume an imported book in SmartBot or log a session for a book you read elsewhere. |
| Learn vocabulary | 10 minutes | Work through up to five new words in French B2/C1, English B2/C1, or Japanese A1. Switch between all three decks and keep separate progress in each. |

One day might look like 5 minutes of news, 10 minutes of reading, and 10 minutes of Japanese. The next day you might swap Japanese for French and keep the other activities. You can add a one-off item such as a walk, using only a title and an estimated duration. Ideas for later include a podcast episode, a journal prompt, and a watchlist item. These can reuse the same planning and progress behavior.

## What the app feels like

The app opens on **Workspace**, with cards for Books, News, Languages, Listen, Movies, and Markets. **Books** opens the offline library, **News** opens the news shortlist, and **Listen** opens the last-used Music, Podcasts, or Radio section. **Markets** opens a price watchlist for stocks, indices, ETFs, and crypto pairs. Languages and Movies open previews. **Today**, **Activities**, and **Progress** manage the daily routine, and Today guides first-time reading setup.

| Screen | What you see and do |
| --- | --- |
| First run | Confirm your time budget and enabled activities, select a starting deck, and go straight to Today. Add a book or news preferences when you first open those activities. |
| Today | See the day's activity time, pages read, and listening time. Review time by activity and topic. Open **Log activity** to record time or pages yourself, or **Reading plan** to manage the daily routine. |
| Activities | Enable or pause activities, change defaults for future plans, choose a vocabulary deck, maintain your current book, and manage your news sources. |
| Activity details | See the chosen headlines, book progress, or vocabulary session. Provide a clear completion action and preserve saved progress when you leave. |
| Reader | Import a book, open it where you stopped, and ask about a passage when you choose to share it. |
| Music | Play recommended tracks from Audius when no music service is saved. Audius keeps playing in the background on Android. Search the free, ad-free Audius catalog, browse regional YouTube music charts, or use your saved service or Spotify playlist. |
| Podcasts | Resume an episode or play the latest from a followed show. Open Find podcasts to search or add an RSS feed. |
| Radio | Tune into a live station, keep listening while using SmartBot, or save a station from its HTTPS audio stream. |
| Markets | Search and save U.S. stocks and ETFs, Vietnamese stocks and VN-Index, selected Euronext stocks and indices, and USD crypto pairs. Scan prices and daily changes, then select a row for its closing-price line or candlesticks. Downloaded prices, range, and chart type are available offline. |
| Ask | Ask a general question or attach an excerpt, using text or a voice recording. Read the answer and optionally play it aloud. |
| Progress | Review a seven-day history and simple totals such as articles read, book sessions, and new words studied. Show skipped or unfinished items neutrally. |
| Settings | Change the daily budget, reminder time, and display preferences. Provide local export, restore, and data deletion controls. Add a connections area when the first account integration ships. |

### Today screen sketch

```text
Today
Tuesday, Nov 24, 2026

Activity time          Pages read          Listening
24 min                 8                   14 min

Time by activity                           [ Log activity ]
Books                              7 min   [ Reading plan ]
Podcasts                          14 min
News                               3 min
…
```

Book reading and in-app News use foreground time, with an idle cutoff. Podcast listening uses playback time, including time while continuing to browse SmartBot. Activity time adds time across categories, including concurrent activities. Keep report records on the device by local date. Keep publisher reading, music playback, and other off-app activities available through manual logging.

Track source pages when a converted PDF retains page boundaries. Record completed sections for text books and earlier conversions. A reading routine uses its starting and ending page when both are known. Keep the report available before routine setup and retain the existing plan actions in a disclosure.

Use large tap targets, readable text sizes, plain action labels, and text alongside color for states. Support dark mode, browser zoom, keyboard navigation, and screen readers. Give each activity one primary action and put occasional actions in its menu. Provide accessible move-up and move-down controls alongside any drag gesture. Give empty states an immediate action, such as **Add a book** or **Turn on an activity**.

### Possible Android home-screen widget

If native Android work begins, the primary widget shows the date, completion count, and all three default activity rows with short labels and completion states. Tap a row to open that activity and tap the header to open Today. A smaller size shows the next activity and completion count. At larger sizes, use available space for extra rows and a remaining-item count when a custom plan exceeds capacity. Show a useful rest-day or all-done state. Test the default plan at normal and larger font sizes on your launcher and adjust the recommended widget size to fit it.

Render the widget from the same local plan as Today. Refresh it after edits and completions, and row links open the current plan when a launcher still shows an older day. Use background refresh for turnover and reconcile the date whenever the app or widget action runs. Android controls the timing of background updates. [Android Glance widget updates](https://developer.android.com/develop/ui/compose/glance/glance-app-widget)

## Daily planning rules

Capture these rules in a small planner that can be exercised with an injected clock and sample activities.

1. **Create today’s plan.** Generate the first plan for the local date on demand when Today or the widget needs it. Use enabled activities, their configured weekdays, default order, and time estimates. Save one plan per date so reopening the app shows the same choices.
2. **Fit the time available.** Start from the user’s budget. Add activities in configured priority order, using a smaller version where available when the normal version will not fit. Try later activities that fit the remaining time. If none fit, offer a smaller target or a rest day. If setup is needed, use an actionable card such as **Add a book** to launch setup for that activity.
3. **Keep edits predictable.** A manual reorder, swap, skip, removal, or budget change applies to today. Changes in Activities affect future plans. Offer an explicit action to apply a new default to today’s pending activities. An item-specific deck change applies to that item; a started vocabulary session keeps its original deck, cards, and progress. You can intentionally exceed the target and see the updated estimate.
4. **Shorten today.** Preview a smaller version of the remaining plan. Keep completed and started items and any item the user pinned. Reduce or drop flexible pending items until the selected remaining-time target is met, or show the time needed for the items being kept. For example, if news is done and you have ten minutes left, use the five-minute book and vocabulary versions. Apply the preview only after confirmation.
5. **Record outcomes.** Items can be pending, in progress, completed, or skipped. Start places the activity in progress. Finish and skip save the outcome explicitly. Offer undo for completion and skip, keeping any saved pages or vocabulary responses. Treat repeated Finish actions as the same completion.
6. **Start fresh tomorrow.** Unfinished items remain visible in their original day’s history. A recurring activity gets a new item when next due. A one-off task moves to another day only when requested. When the device time zone changes, use its local date for Today and preserve the original date and time zone on saved plans. If the date was already visited, reopen that plan.

The first planner uses rules you can understand and adjust. Future calendar availability can supply optional time windows without changing these rules for offline or unconnected days. Consider suggestions based on your habits only after the pilot shows where the existing rules fall short.

## Activity details

### News

- Present ten matching headlines initially when available. Scrolling to the end of the headlines appends the next ten from the edition. Show title, publisher, and publish date when supplied. Deduplicate links and favor a mix of enabled publishers on the first page.
- Use article opens to recommend fresh, unread stories with similar topics or publishers. Keep reading activity on the device and respect explicitly selected languages and topics. Settings lets readers turn personalization off or reset what it learned. A fresh or disabled profile uses the freshness-based edition.
- Make the news list available outside Today. Display the article in SmartBot when the provider permits it, with attribution and a link to the original. Where only headlines or excerpts are available, link to the publisher for the full text.
- Fetch from publisher RSS or Atom feeds whose terms permit the intended use. Keep the news provider replaceable so a licensed API can later supply the same headline records. A publisher such as The Guardian is a candidate to evaluate for the private pilot if it fits your preferences. [The Guardian’s RSS guidance](https://www.theguardian.com/help/feeds)
- Mix community picks and projects from Hacker News with technology and business coverage from US, French, and Vietnamese publishers. Offer narrower interests for startups, AI, programming, and open source. Keep the feed useful across the chosen languages and link community posts to their discussions.
- Keep Government of Canada releases out of current editions and recommendations. Previously saved releases stay available in Saved.
- Cache permitted headlines and article text with a visible feed update time. A star saves a story for later, independently of the daily plan. Refreshing feeds preserves starred articles and their downloaded text.
- Put topic navigation above the headlines. **All** covers every available topic in the selected languages. The three-dot button after **Science** opens the additional topics and **Saved interests**. Keep English, French, and Vietnamese language preferences and multiple saved interests under Settings. Remember the last topic opened. The saved collection spans all languages and interests. Source toggles and Android Share capture are follow-up options. A keyed API goes behind a server adapter if provider credentials must be kept secret. Confirm rights, coverage, limits, and cost before opting in. News API’s Developer tier is limited to development and testing, which matters even for an internal release. [News API terms](https://newsapi.org/terms)

#### Verify news sources

- Open several recent article links from each feed being added or reviewed in a fresh, signed-out browser at mobile width. Block cookies or reject optional cookies. Confirm the entire article or community discussion remains readable, including content below the first screen.
- Use feeds whose articles are free to read without an account, payment, or consent to optional cookies. For a publisher with mixed access, use a documented free-only feed or an explicit publisher-provided access flag that identifies free entries. Leave unverified entries out. A successful RSS or Atom response only confirms that the feed can be downloaded.
- Record the feed, sampled destinations, access conditions, and any failures in the implementation notes. Remove a source from new editions if its reading access changes. Preserve existing saved headlines and reading history.

### Books

- Import your own readable ebook files into a local library. Open a book directly or from the Today plan and save a position that survives closing the app. Start with the format used by the pilot books.
- Add a title, optional author, and optional reading link or current position. Choose a current book. The daily card suggests picking up from your saved position and shows a time target you can change.
- Log a session with a page, percentage, or chapter in the same unit the book already uses. Allow completion with just minutes read. Support a book in paper, reader app, or audiobook; for an audiobook, you can use the chapter field initially.
- Keep elapsed reading optional in the first build. Add a timer or Google Books/Open Library metadata lookup only if manual entry or timing becomes a friction point. When a book is finished, offer to pick the next book while preserving its sessions.

### Assistant

- Open Google Search by default and let the reader select a different provider in Settings.
- Use OpenAI or Gemini for general questions. Add questions about a chosen book or news excerpt through the same assistant, and show the excerpt being attached before the question is sent.
- Add text questions first, followed by microphone input with a reviewable transcript. Show the answer in text and offer playback for spoken answers.
- Keep API credentials on the backend. Imported books, reading history, and other personal data stay local unless you choose what to include in a request. Keep the reader usable when the assistant is offline or unavailable.

### Languages

- Ship three offline starter decks and let you switch among them from Today or Activities: French B2/C1, English B2/C1, and Japanese A1. Tag French and English cards by level and start each deck with a mix of B2 and C1. A starter target of at least 35 new terms per deck supports a week of five-word sessions in any one deck. Keep progress and due reviews separate per deck.
- A card contains a word or phrase, a meaning in your chosen study language, and an example. French and English decks can focus on useful collocations and usage. Japanese cards can show kana, optional kanji, and optional reading help. Use original examples or appropriately licensed content.
- A standard session offers five new words if the deck has them. Reveal each meaning and rate whether you remembered it so the app can schedule a review. Offer due reviews as a separate action and show the counts for new and reviewed cards. A short session can use fewer words. When a deck runs low, show the available count and offer reviews or a deck switch. Save after each card so you can resume where you left off.
- Start with simple review intervals and adjustable targets after the pilot. Local user-created cards or a portable import format are options if the starter decks become too small. Add a SmartLingo link or API adapter only if it serves an actual need after the pilot.

## Architecture

### Mobile web and native options

SmartBot ships HTML, CSS, and native JavaScript modules. The browser opens `web/index.html` from a static host or the loopback Python preview. The Android APK bundles the same tree and opens it at `https://appassets.androidplatform.net/assets/index.html` through WebView. Browser and Android installations each keep their own local progress. [Browser preview](../README.md#browser-preview) · [Android installation](../README.md#install-on-android)

Browser offline access starts after the service worker has cached the required assets. The Python preview fingerprints the web tree and its `/refresh` page waits for worker activation. Static hosting uses the fallback cache version in `web/sw.js`. Android answers the worker URL with a no-op script and loads web assets from the APK. Keep the browser origin and the Android WebView origin stable across updates to retain local data. [Offline asset decision](decisions/offline-assets.md)

The [original Android slice](plans/first-android-slice.md) is a reference for a future native interface or launcher widget. Evaluate reminders and cross-device access in the pilot. If synchronization is needed, start with routine settings and completions, with explicit conflict handling and local changes queued while offline.

### Application boundaries

```mermaid
flowchart LR
    Entry["Browser HTML or Android WebView"] --> Shell["App shell and hash routes"]
    Shell --> Features["Feature UI"]
    Shell --> Players["App-wide players"]
    Features --> Domain["Planner and activity logic"]
    Features --> Repos["Feature repositories"]
    Players --> Repos
    Repos --> BrowserData["IndexedDB and local storage"]
    Features --> Providers["Feature provider adapters"]
    Providers --> Preview["Python preview APIs"]
    Providers --> Catalog["Local or hosted Node service"]
    Providers --> Router["Android asset and API router"]
    Players --> Native["Android playback bridge and Media3"]
    Native --> NativeData["Native playback preferences"]
```

| Entry point or module | Ownership |
| --- | --- |
| [`web/index.html`](../web/index.html), [`web/app.js`](../web/app.js), [`web/routes.js`](../web/routes.js) | Boot, hash resolution, route mounting and focus, one active screen disposer, and app-wide player lifetime. |
| `web/*` feature modules and styles | Today, Books, News, Listen, Markets, Workspace, and Assistant own their screens. Listen's shared header and tab key live in [`listen-header.js`](../web/listen-header.js). Shared HTML escaping lives in [`html.js`](../web/html.js). |
| [`planner.js`](../web/planner.js), [`activity.js`](../web/activity.js), `*-repository.js` | Daily plan and activity rules, persisted records, and transaction boundaries. Planner rules can run without the DOM. |
| [`scripts/preview.py`](../scripts/preview.py), sibling API modules, and [`market_response.py`](../scripts/market_response.py) | Loopback serving and HTTP dispatch. Feature API code handles provider calls, and the Markets response module maps request parameters and results at the preview boundary. |
| [`podcast-service/handlers.mjs`](../podcast-service/handlers.mjs) | HTTP handlers shared by the local Node server and hosted functions. The catalog and YouTube modules handle their respective provider formats. |
| Android [`MainActivity`](../android/app/src/main/java/io/github/trinamntn08/smartbot/MainActivity.java) and [`AppAssetRouter`](../android/app/src/main/java/io/github/trinamntn08/smartbot/AppAssetRouter.java) | The activity owns navigation, the WebView lifecycle, file picking and bridge registration. Both interceptors delegate asset and provider requests to the router. Audius and Podcasts share the native media playback service. The book OCR bridge owns native text recognition. |

Feature renderers read and write through their repositories and request external data through their provider adapters. The shell can mount a screen and call the cleanup function it returns. Players are owned by the shell so normal screen transitions can keep listening active.

Top-level screens use URL fragments. Feature screens that take over the current view, such as a Markets chart or a Podcast episode list, use [shared session history](../web/navigation.js) and restore their view when it changes. Android Back, browser Back, and a swipe from the left edge use that same history. Inline controls such as chart ranges and player settings stay on the current screen.

### How to add an activity

Add a feature renderer and route to `web/routes.js` and `web/app.js` as needed. A Workspace card is defined in `web/workspace.js`. If the screen creates requests, listeners, or timers, return cleanup to the shell and test navigating away while work is pending. Keep provider-specific parsing alongside existing provider adapters. Put new persisted state behind the feature repository, preserve earlier records, and add new browser assets to `web/sw.js`. Use [Development](../README.md#development) for the affected checks.

The broader scheduling roadmap includes a shared activity registry with stable type IDs, defaults, short variants, and completion actions. A future widget would use the same stored plan and completion rules as Today. Retain meaningful labels and duration in history so renamed or disabled activities remain readable.

### Local data and resilience

| Store | Current data |
| --- | --- |
| IndexedDB `smartbot`, `routine` store | Reading plan and edits, outcomes and activity history, saved News, followed podcasts, and browser podcast resume records. |
| IndexedDB `smartbot-library` | Book metadata and reader positions, text or converted sections, and original PDF files. Reader mode and source-page mappings retain positions for newer PDFs. Older converted records can still reopen in Text. |
| Local storage | Appearance, Workspace and Listen preferences, reader settings and last-opened book, News edition and recent cache, podcast speed, and Markets watchlist, chart settings, and downloaded prices. |
| Android native playback preferences | Media3 checkpoint and episode resume state on the device. |
| Browser Cache Storage | Offline web assets, versioned by scope and revision. This cache has a separate lifecycle from saved plans, files, and preferences. |

Use the persisted plan as the source of truth and keep its edits and outcomes transactional. Stage provider results through the appropriate adapter and repository so a fetch failure leaves saved content usable. Preserve the existing database versions, storage keys, bridge messages, and app origin during mechanical refactors.

For a future local backup, use a versioned format for routines, history, and user-created content, and preview an atomic restore before replacing stored data. Keep provider credentials outside normal records and exports. When account connections are added, disclose the data each connection uses, protect tokens with platform-backed storage where applicable, and remove account tokens and provider-only cache on disconnect.

## Integrations and release order

| Integration | First useful version | When to build it |
| --- | --- | --- |
| News feeds or API | Display a short list of attributed headlines and open the publisher. Swap the source adapter without changing Today. | Feed support in the web release. Consider a paid or licensed API if feeds cannot supply your chosen languages or topics. |
| Google Calendar | Use read-only free/busy windows to suggest when a plan could fit. Keep the plan usable when access expires and show when availability was last checked. | After the pilot if finding time is the main difficulty. Test permissions and verification requirements for the intended audience before adding public onboarding. [Calendar free/busy](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query) · [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth) |
| Gmail | Capture a link or a user-selected snippet from an app that shares it, or add a manual email follow-up. Explore mailbox access if there is a clear repeated use case. | After the pilot. Confirm the actual Gmail share workflow on the phone first. Account-wide metadata and read-only scopes are restricted and can have additional verification and assessment requirements. [Android share targets](https://developer.android.com/develop/ui/compose/sharing/receive) · [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) |
| Netflix | Add a watchlist activity from a pasted title or link, open it externally, and mark it watched manually. Explore optional local CSV import only if viewing history is useful. | After the pilot. Start with the link workflow. Treat automatic account synchronization as a candidate only if a supported integration is available for this use. [Netflix viewing activity export](https://help.netflix.com/en/node/101917) |
| SmartLingo | Try opening an existing lesson on its website. Evaluate a deck or progress adapter if a supported interface becomes available for the phone. The sibling repo documents its current preview API as loopback-only. | Optional. The planned built-in decks support the pilot independently. |
| Cross-device access | Share routine defaults and progress across phone and desktop browsers. | Confirm the desired data to sync, authentication, and conflict rules before choosing a backend. |

A link, a data provider, and an account connector have different responsibilities. An activity can start with a link and add a provider later. Provider failures, revocations, and stale data surface in the affected activity with a usable fallback. Keep calendar changes, sending mail, and other actions that write to external accounts outside the first versions of their connectors pending a separate design for confirmation and recovery.

## Implementation milestones

| Milestone | Build | Completion check |
| --- | --- | --- |
| 1. Validate the daily flow | Sketch Today, Activities, and a vocabulary session. Walk through a normal day, a 10-minute day, and a day with no news connection. Pick initial sources and confirm the pilot phone. | You can explain how to start, edit, and shorten today’s plan from the sketch. |
| 2. Build a first working slice | Initialize the mobile web app and build one local activity from onboarding to completion and history. Add unit tests for dates, budgets, and duplicate actions. | A phone browser can start and finish a local activity offline after its first load, and progress survives reopening the app. |
| 3. Read in SmartBot | Import a book and resume from a saved position. | The same book and position reopen offline in the browser and phone app. |
| 4. Ask by text or voice | Connect a GPT backend. Add general questions, chosen reading context, voice input, and optional spoken playback. | A typed or spoken question produces an answer. The reader remains usable when the assistant cannot connect. |
| 5. Add news and vocabulary | Add publisher-backed news and three switchable vocabulary decks. Complete today-only editing, one-off items, and shortening. | You can use the tools from Today or directly. Each deck maintains its own state. An unavailable feed leaves the rest of the app usable. |
| 6. Finish pilot readiness | Add accessibility improvements and local export and restore, then use the app on your phone through a normal week. | The app works with large text and a screen reader, restores personal data, and preserves progress across an update. |
| 7. Expand one use case at a time | Choose calendar availability, richer sources, cross-device access, a native launcher widget, or another activity based on the pilot. | The chosen addition demonstrates its benefit while the core app works with it disabled or unavailable. |

## Testing and pilot measures

- **Planner tests.** Verify priorities and shortened variants respect the budget, manual changes persist, weekday and rest-day settings work, and switching dates across midnight, daylight saving, or travel reuses the correct saved plan. Test that consecutive opens and duplicate taps produce one plan and one completion.
- **Storage and activities.** Test persistence after process death, database migrations once a schema ships, interrupted vocabulary sessions, deck isolation, book position changes, mixed or invalid backup files, and restoration from a valid export. Test a feed timeout, malformed or duplicate entries, unavailable articles, and offline startup with and without cache.
- **UI and device checks.** Test onboarding, finishing and undoing an activity, editing while in a session, reopening offline, day changes, large text, dark mode, and screen readers. Run planner tests and test the normal workflow in the pilot phone's browser. See the [README](../README.md) for development commands.
- **Upgrade and performance checks.** Seed the previous version with a plan, books, saved news, an empty watchlist, and listening progress. Refresh at the same browser origin with an older tab open, then reopen offline. Compare the APK web assets and signing certificate and install over the prior build on Android. Measure startup, navigation, and reader work using the same device, saved state, and cache setup across revisions. [Refactor verification](plans/refactor.md#verification)
- **Pilot measures.** Target a usable plan within a minute of first launch. On the next day, aim to see the plan and start an activity in one tap after opening Today. As a starting measure of usefulness, look for at least one completed activity on five of seven pilot days and ask whether the plan saved decision time. Review frequent edits and skips as feedback about defaults. Keep these observations local.

## Decisions to settle during the design and pilot

1. What phone and browser will you use for the pilot?
2. Which languages, topics, and publishers should the shortlist cover? Should it lean toward local news, international news, or a mix?
3. What language should appear on the definition side of the vocabulary cards? Do you want Japanese reading help shown by default?
4. What book or audiobook will you start with, and do pages, minutes, or chapters feel easiest to record?
5. Do you want a morning reminder, and should weekends have different activities or a smaller budget?
6. Should 15–30 minutes be your default every day or vary by weekday?
7. Would you prefer a quiet weekly summary, a streak, or activity totals only?
8. After a week of use, which repeated problem would justify the first extension: finding free time, switching between devices, handling email follow-ups, or something else?
