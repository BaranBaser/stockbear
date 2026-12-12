# Outstanding StockBear requirement coverage

This inventory follows the 52 numbered requirements in the December recovery
brief. The historical ID registers remain in Git:

- MASTER_AUDIT: `git show 17429d1:docs/development/MASTER_AUDIT.md` (95 audit IDs).
- TASK_REGISTER: `git show 6abef2c:docs/development/TASK_REGISTER.md` (46 SB tasks).
- REL-01–14: recovered IMPLEMENTATION.md. The progress tracker records current
  evidence. The 95 audit and 46 SB historical statuses are not carried forward
  as current completion. A row-by-row audit of those historical IDs remains open.
- No standalone TV register was located in the inspected project attachments or
  Git paths. Preserve existing TV IDs if the source is recovered.

| ID | Status | Current evidence or gap |
| --- | --- | --- |
| 1 | IN_PROGRESS | Catalog `sync`/`rollback` replace Unix `flock` with a persistent SQLite sidecar `BEGIN IMMEDIATE` writer lock. Full Windows suite passes including concurrency, rollback and crash-recovery cases; Linux runtime execution remains unverified because no local runner is available. |
| 2 | TESTED | Provider price lexemes flow through portfolio rows/aggregate multiplication/P&L/two-place CSV, validated average-cost persistence and 12-place weighted merges, alarm threshold/evaluation/history, Watchlist, Compare, home movers, AI/screener tables, Analysis OHLC/52-week fields and PDF quote/base. Analysis position totals use exact decimal multiplication. Legacy numeric records remain readable. Forecasts/indicators are model-derived values, rounded for presentation and explicitly not source-precision or accuracy claims. Full suite and 390px precision UI fixture passed. |
| 3 | IN_PROGRESS | Separate quote asOf/fetchedAt, cache hits preserve times, synthetic HTTP 429 and partial failure. UI now explicitly says delay duration/live status are unverified. Actual entitlement/freshness and catalog verification timestamp remain open. |
| 4 | IN_PROGRESS | Wrong explicit BIST currency rejected; all six index symbols and COMEX units retained. Full canonical migration open. |
| 5 | TESTED | Independent Yahoo history/quote validation and caches. Comparison no longer caches fetch errors as successful empty data. |
| 6 | IN_PROGRESS | Official BIST 2026 holidays and half-day close, Istanbul date and unknown years. 2027+, full auction hours, US and crypto open. |
| 7 | TODO | Full indicator inventory across every surface. Existing numerical tests retained. |
| 8 | TESTED | Williams calculation, invalid/flat fixture and synchronized guides. Verified closure coverage remains separate. |
| 9 | IN_PROGRESS | Stochastic zero, MACD warm-up and pane guides covered by checkpoints. Independent warm-up browsing all timeframes open. |
| 10 | IN_PROGRESS | Positive, unique nearest-first support/resistance and observed vs calculated distinction. Full ATR and missing case matrix open. |
| 11 | IN_PROGRESS | Six closes and +50% fixture. Verified asset-specific sessions open. |
| 12 | TESTED | Chart Studio, Analysis, AI replay and the historical screener share candle rendering and the source OHLCV inspector. Replay/screener previews stop at the exact source candle. Headless checks covered Analysis keyboard navigation, replay and screener source-session previews at 390 px, and Chart Studio at 1440/1280/390 px. |
| 13 | IN_PROGRESS | Four drawing tools, tag/color edit and deletion, visibility, pointer and form, resize observer and stable drawing layer. Remaining style and independent indicator controls open. |
| 14 | IN_PROGRESS | Stable pings and name/sequence storage with editable bounded labels/notes, optional buy/sell tags and an explicit forward-link editor constrained to the same series and symbol. Legacy records retain automatic next-sequence links; deleting a target clears the override and restores automatic behavior. Archived annotations remain account/guest local; server/device sync remains unverified. |
| 15 | IN_PROGRESS | Signed directed differences now follow either the explicit ping target or the legacy automatic successor. Link validation rejects cross-symbol and backward links. Wider export/UI precision and cross-device behavior remain open. |
| 16 | TESTED | Price-pane intersections, touching, gaps, snapping and navigation. Broader scale and mobile visual acceptance open. |
| 17 | IN_PROGRESS | Browser-local account or guest drawings/pings and local zoom. Full preference ownership and device sync open. |
| 18 | IN_PROGRESS | Chart marks two-bars-later-confirmed swing support/resistance, 20-session close breakouts and two-candle bullish/bearish engulfing patterns; markers appear at their confirmation close, partial tails are omitted, and append-prefix invariance tests pass. Other pattern families, provider correction versioning and authoritative closed-session state remain open. |
| 19 | IN_PROGRESS | Existing headless Playwright fixtures at 1440/1280/390 px verify exact OHLCV/source timestamp, cursor/touch crosshair, persistent zoom and no horizontal overflow. The chart now supports keyboard candle navigation with ArrowLeft/ArrowRight and Home/End; pure navigation tests cover movement, bounds and empty data. Full UI reference and keyboard/touch acceptance matrix remains open. |
| 20 | TESTED | Unrestricted reset, exact bounds/order and range validation. Reported provider 99.99% incident not reproduced. |
| 21 | IN_PROGRESS | Source 52-week labels and strict 15% tests. Full responsive and all volume surfaces open. |
| 22 | IN_PROGRESS | Unsupported P/E removed; legacy P/E URL falls back. Catalog sector coverage open. |
| 23 | IN_PROGRESS | The verified 2026 BIST date screener starts on explicit submit, reuses only the selected session evaluation per symbol, and reports exact next-session closes and observed direction. Headless mobile checked submission and the source chart. Other years remain open. |
| 24 | IN_PROGRESS | Decision reason, score, timestamps and rule version are exposed. Replay and screener show observed next-close movement and its direction relative to AL/SAT, with separate states for neutral signals, unchanged closes and missing outcomes. Tests cover each state and mobile rendering. Historical revision and full trigger/invalidation lifecycle remain open. |
| 25 | IN_PROGRESS | Existing thresholds and volatility gate retained. Separate distributions and five-label experiments open. |
| 26 | IN_PROGRESS | MGROS/THYAO/KTLEV synthetic quote/history/analysis and 50-symbol batch exist. Shared screener/chart/tracker event evidence open. |
| 27 | IN_PROGRESS | Date-selectable daily BIST replay and paginated multi-symbol screener are implemented only for verified 2026: check covered trading dates for missing/closed/partial bars, compute each score from its own historical prefix, and pair it with the next observed session close/direction. Unknown years explicitly block. Intraday/auction hours, other asset calendars, point-in-time universe/corporate actions and source repair history remain open. |
| 28 | TODO | Verified next-session forecast cards. |
| 29 | IN_PROGRESS | Chronological walk-forward, naive baseline, final split and explicit simulated cost inputs. The strategy and buy-and-hold now use the same cost assumptions for full and held-out comparisons. Model acceptance and point-in-time corporate actions remain open. |
| 30 | IN_PROGRESS | Kronos default off and response validation retained. Real input contract, recency and external service evidence open. |
| 31 | TESTED | Report shows model base/time separately, equal states are neutral, PDF/PNG downloads verified with fixtures. |
| 32 | IN_PROGRESS | Historical owner RLS migration and tests restored. No local PostgreSQL rerun, application sync or real two-account/device check. |
| 33 | IN_PROGRESS | Version 1 JSON backup import validates known data/preferences schemas, previews overwritten keys, revalidates stale state, and rolls back earlier writes on storage failure. Account deletion remains unsupported without verified server ownership APIs. |
| 34 | IN_PROGRESS | Existing portfolio restrictions retained. Audited accounting and multi-asset portfolio open. |
| 35 | IN_PROGRESS | Durable local history separation, cross-tab claim locking, freshness/creation guard, supported-unit input and enable refresh. Full delivery and genuine device testing open. |
| 36 | BLOCKED | No verified scheduler, provider, or real delivery environment. |
| 37 | IN_PROGRESS | Existing strip and top-ten mover work retained. Official KAP mapping and tick rules open. |
| 38 | IN_PROGRESS | Six home tiles open the exact chart symbol. Central shared analysis routing audit open. |
| 39 | BLOCKED | Verified logo rights/approved assets not supplied. |
| 40 | IN_PROGRESS | Mobile three-headline text fallback present. Carousel and full acceptance open. |
| 41 | TODO | Full news classification, calendar metadata and authoritative integration. |
| 42 | TESTED | Six market identities and partial-429 styling tested headlessly. Sparklines already use their own series. |
| 43 | IN_PROGRESS | Local empty/error and touch improvements. Cross-app UX and export matrix open. |
| 44 | TODO | Remaining onboarding, support and retention work. |
| 45 | BLOCKED | Original TV coverage register unavailable. Listed requirements remain in scope. |
| 46 | IN_PROGRESS | Git credential check and moderate audit gate. Historic security work not blanket-transferred; distributed protections and auth tests open. |
| 47 | BLOCKED | Provider redistribution, cache and derived-data rights require verified authorization. |
| 48 | BLOCKED | Real operator identity, legal approvals and data safety declarations unavailable. Local policy work open. |
| 49 | IN_PROGRESS | Windows build/smoke/audit. Full REL-01–14 reconciliation and release environment checks open. |
| 50 | IN_PROGRESS | Opt-in PWA, safe offline shell and recovery tested in Chromium. Native install and update validation remain open. |
| 51 | IN_PROGRESS | Android origin/manifest/signature checker and three fixture tests restored. SDK, verified origins/keys and device verification open. No APK/AAB. |
| 52 | IN_PROGRESS | Silent beta protocol and observation template below. Actual volunteers and results pending authorization. |

## Silent beta protocol

Use an isolated guest build with explicitly labelled test prices and alarms.
Assign five consented volunteers: M1–M3 on mobile and D1–D2 on desktop.
Ask them to think aloud and let them try the tasks unaided before offering
help. Keep personal details and real notifications outside the test record.

1. Find the MGROS quote and tell the observer its source timestamp and whether the price is delayed or live.
2. Open THYAO analysis and explain its current signal and any listed invalidation. An explicit absence of invalidation is an acceptable answer when none was generated.
3. Create a KTLEV test alarm, reload, and show that the alarm is still present. Record the observed notification behavior separately from persistence.

Record one row for each of the 15 attempts.

| Volunteer ID | Device and viewport | Build SHA | Task | Elapsed seconds | First click | Help | Result | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

Pass requires at least four of five unaided successes on each task, all five
volunteers correctly interpreting latency, and zero critical errors. Record
unfinished tests, exclusions and support separately. No volunteers have been
recruited or tested in this work.
