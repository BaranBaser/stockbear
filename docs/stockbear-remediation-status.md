# StockBear remediation progress

Baseline: `58b2c07` (`main`, clean at start). Source: `stockbear-brief/IMPLEMENTATION.md`, supplied in the session as `C:\Users\Baran\AppData\Local\Temp\IMPLEMENTATION.md`.

## Verified baseline

- `npm ci` completed from the committed lockfile. npm reported 7 low-severity audit findings; no dependency changes were made. Two install scripts (`core-js`, `esbuild`) were not approved by npm's script policy.
- `npx tsc --noEmit`: passed.
- `npm run lint:check`: passed with one existing `react-hooks/exhaustive-deps` warning in `src/routes/piyasa.tsx`.
- `npm run build`: passed.
- `npm run smoke`: passed, covering health methods, 15 routes, 44 assets, 404 and retired service worker.
- `npx vitest run --exclude src/lib/__tests__/catalog.test.ts`: 137 tests passed.
- Full `npm test` after changes: 144 passed, 2 failed because the catalog publisher invokes the Unix `flock` executable, which is unavailable on this Windows host. The same two catalog publish/recovery tests failed at baseline. Non-catalog regression: 140 passed.
- Live quote freshness, entitlement, and true end-to-end market behavior were not verified. Do not treat catalog seed metadata or mockups as production quotes.

## Roadmap status

| Phase | Status | Evidence / blocker | Next task |
| --- | --- | --- | --- |
| A. Financial precision and market data | PARTIAL | Existing BigInt decimal returns, provider quote/history guards, partial refresh retention and volume formatting remain. Market parser marks the latest candle partial only when provider current-period start/end brackets both now and that candle. Targeted tests prove unfinished candles are excluded from backtest. Currency totals/export round-trips, licensed quote freshness and official 50-symbol data entitlement remain unverified. | Keep financial export and licensed-provider checks blocked until fixtures/rights are available. |
| B. Session calendar and numerical correctness | BLOCKED / PARTIAL | Session-return numerical tests and partial-candle exclusion in backtest are implemented. No authoritative BIST full/half-day calendar or verified 2027 coverage is present. The provider's single period marker is not a BIST calendar. | Add calendar-driven session tests when an official source is available. |
| C. Indicator engine | COMPLETE | Williams %R(14) validates full OHLC lookback and returns null for insufficient/invalid/flat inputs. Tests cover -20, -100, 0 and bad candles. RSI chart uses shared Wilder smoothing and fixed 30/70 guides, neutral RSI is 50. VWAP skips invalid/zero-volume bars and is disclosed as a bar-range proxy. MFI, RVOL, Donchian, Supertrend and Ichimoku midpoint calculations were added without adding weights to production signals. Support/resistance validates positive supports, unique support/resistance levels, nearest-first order, and separates observed swings from Fibonacci projections. No TA-Lib parity claim. | Preserve indicator warmup semantics and keep unvalidated indicators out of signal weights. |
| D. Chart Studio, drawings, pings and screener | PARTIAL | Existing chart library retained. Chart gained Williams %R, separate interval/range controls including 5m/15m/60m/daily, and zoom preservation across indicator toggles with reset on symbol/range/interval change. Pings have account/guest local scope, Web Locks guarded writes and sequence allocation, time/price anchors, chart markers, linked line segments, series rename and exact directed price/return/time difference. Guest storage is included in clear-local-data. Screener defaults unbounded, rejects contradictory ranges, names strict 15% 52-week boundaries, displays missing endpoints and uses raw numeric top-ten mover ranking. Missing drawing toolbar, rich OHLCV/source crosshair, shared indicator panes, and server/device sync remain. | Keep drawing/sync acceptance blocked pending full user persistence and interaction policy. |
| E. Signal intelligence and session replay | PARTIAL | Forecast/signal output now records observation time, baseline rule version and whether the existing volatility gate changed an AL to BEKLE. Engine and backtest reject unordered/future source candles. Existing thresholds and weights remain untouched. Point-in-time session replay, marker prefix invariance, invalidation events and final calibrated signal validation remain unverified. | Replay and confirmation-time features require verified calendar and point-in-time source records. |
| F. Forecast validation and backtesting | PARTIAL | Existing chronological, non-overlapping 5-session walk-forward remains. It now rejects future and provider-marked partial observations, and reports MAE, RMSE, MASE when defined, naive last-close baseline MAE, directional accuracy, MAPE, before-cost strategy return and max drawdown. These are mechanical backtest outputs, not accuracy claims. Kronos response parsing validates exact horizon length, chronological future targets, range and OHLC geometry, yet the feature is disabled by default because instrument/currency/input history contract is not verified. Final held-out tuning, point-in-time universe/corporate actions, transaction costs and calibration remain incomplete. | Leave model validation and intraday forecasting blocked until evidence and licensed feed are available. |
| G. Account sync, alarms, portfolio and reports | PARTIAL / BLOCKED | Existing guest-local records, alarm quote guards, idempotent event claims and currency restrictions remain. Chart ping records are isolated by authenticated user ID or guest namespace, included in clear-local-data, and explicitly report local-only sync status. Existing portfolio/watchlist/alarm storage itself remains shared browser-local storage across auth identities. No RLS/schema migration, account sync, durable outbox or closed-tab/device notification infrastructure exists. | User sync, account-wide data isolation and background delivery require an additive server storage/RLS architecture and infrastructure. |
| H. Responsive UX, content and release readiness | PARTIAL | Mobile homepage shows up to three provider-returned dated headlines under hero without repeating the top strip and hides the desktop news panel on mobile. Headless desktop/mobile routes and interaction screenshots verified. No mockup values were used. Synthetic fixtures exercise MGROS/THYAO/KTLEV quote→history→analysis and the first 50 BIST batch. No live entitlement, actual two-device beta, pre-change screenshot baseline or release/deployment verification. | Complete only with supported real-data, official calendar, account isolation and release evidence. |

## Reconciled prior work

- `AUDIT_FIXES.md` records the existing F01–F14 remediation and its limitations. Reuse those safeguards rather than repeating them.
- `docs/stockbear-kapsam.md` records catalog work G01–G06 as partial and official-source/licensing gaps as blockers. Do not fabricate a full catalog or provider entitlement.
- Existing tests cover market-feed validation/caching, portfolio policy, alarm events, session returns, analysis quality, forecasts, catalog reconciliation and route smoke. UI mockup values are illustrative only.

## Local checkpoint

- Local checkpoints `3db219e` (MACD warmup) and `1a3e629` (stochastic, market timestamp and decimal returns). Subsequent consistent volume formatting passed targeted tests, typecheck and semantic lint. Pending local checkpoint commit.
- Remote push, merge, production mutation and deployment are out of scope.

## Resume log — 2026-12-10

- Resumed at `5fe5a90`. Added the requested terminal-only / no-GUI execution restrictions to `AGENTS.md`.
- Phase C: added pure Williams %R(14), returning null for incomplete/invalid OHLC lookbacks and flat ranges and positive zero at the upper bound. Tests cover -20, -100, 0, insufficient history, flat range, NaN and malformed candles. Support/resistance levels now filter nonpositive supports, deduplicate, and sort nearest-first.
- Phase C verification: indicator suite 40 passed; related analysis/market tests 50 passed; non-catalog regression 146 passed; typecheck, build, lint and smoke passed. Full suite 150 passed, 2 pre-existing catalog tests failed because Windows lacks `flock`, matching the baseline failure. Existing lint warning in `piyasa.tsx` remains. Smoke covered 15 routes and 45 assets.
- Phase D–H remain partial. External blockers include official BIST calendar/data entitlement, licensed real-market validation, portfolio/watchlist/alarm account isolation and sync, actual device/background delivery, point-in-time replay, cost-inclusive held-out model validation and real-user beta. No production/deployment claims.
- UI references were opened only for the UI phase. Headless screenshots were generated in `.output/` and critical desktop/mobile routes returned HTTP 200. These are post-change screenshots only because no pre-change screenshot baseline was captured in this resumed session.
- Latest full regression gate: 177 passed, 2 catalog publisher tests failed because Windows lacks the `flock` executable, matching the unchanged baseline test/tool dependency. Typecheck, production build, smoke, targeted indicator/market tests (57 passed), and semantic lint passed. Lint has one existing `piyasa.tsx` hooks warning. Smoke covered 15 pages and 46 assets.
- Kronos remains disabled by default. If explicitly enabled, response symbol and TRY currency metadata are now mandatory and tested, in addition to horizon, timestamp and OHLC geometry validation.
- Checkpoint `806ea46` contains Phase C. D–H local changes have passed the available verification gates and are ready for a local checkpoint; Phase D–H remain partial as listed above.
- Local checkpoints `1c1316d` (D–H verified available work) and `c670573` (complete positive, unique, nearest-first support/resistance assertions). Working-tree-only generated `src/routeTree.gen.ts` status is preserved because its content matches the current committed version and was not staged.

## Windows catalog publisher

- Replaced the external flock wrapper with a Node 24 SQLite writer transaction on a persistent sidecar. Sync and rollback acquire it before reading the active snapshot. The OS releases the lock on process exit. Leave the sidecar in place and run only the upgraded publisher against that catalog.
- Windows validation: catalog 6/6, including concurrent publication, rollback and forced process exit; full suite 179/179. Linux execution was not verified locally.
- Recovered IMPLEMENTATION.md and UI-REFERENCE.html from the prior task's temporary attachments. MASTER_AUDIT.md and TASK_REGISTER.md remain available in Git history; their unfinished requirements still apply.

## Chart Studio viewport and inspection

- REL-07/08: price, RSI and Williams %R now use one chart time scale. Oscillators keep their fixed bounds and guide lines. Cursor and tap show the selected bar's original timestamp and unrounded values from the parsed history response, including the partial flag when present. Zoom is saved per symbol, range and interval in browser storage.
- Validation: headless Chromium at 1440, 1280 and 390 px with synthetic history exercised candle details, cursor/touch and no document overflow. Desktop exercised zoom storage and reload. Full Windows suite 179/179, typecheck, semantic lint (existing piyasa warning), build and smoke (15 pages, 46 assets) passed. The generated route tree retains its pre-build bytes and working-tree status.
- Chart drawing tools, explicit ping snapping/intersections, verification against the full reference, and exact upstream decimal strings remain open. Next implement drawing persistence and chart interaction, then resume screener/signals, replay, forecast validation, account/alarms and UX gates in that order. Historical MASTER_AUDIT and TASK_REGISTER items remain in scope.

## 2026-12-12 · Financial integrity

- Phase A item 5: historical and current-quote validation use independent cache entries. Valid bars survive absent quote metadata. Known symbol and BIST currency mismatches still fail. Comparison shows individual fetch errors rather than caching empty arrays as successes.
- Phase A items 3–4, partial: preserve the first HTTP fetch timestamp on server cache hits and reject explicit non-TRY BIST responses. Index moves reuse decimal return arithmetic. Source delay and full canonical identity still require verification.
- Windows targeted tests 29/29 and full suite 182/182. Typecheck, lint (existing piyasa warning), build and smoke (15 pages, 46 assets) passed. Route-tree bytes unchanged.
- Phase A item 1: Linux execution blocked locally. WSL is not installed and Docker is unavailable. Windows concurrency, rollback and forced-termination evidence remains valid.
- Recovered 95 audit IDs from MASTER_AUDIT at 17429d1 and 46 SB IDs from TASK_REGISTER at 6abef2c. REL-01–14 remain scoped by IMPLEMENTATION.md. No standalone TV requirement list was located in the checked Git paths. These counts establish source coverage only, not completion.

- Phase A item 2, partial: Node 24 captures original Yahoo quote/OHLCV number tokens, retaining numeric fields for chart geometry and models. Candle geometry, quote change, screener price/return boundaries, 52-week proximity and screener ordering use exact decimal comparison or arithmetic. Repeating displayed returns retain the existing eight-place half-away-from-zero policy. Chart OHLCV shows original tokens and separates missing volume from zero. Analysis, portfolios, alerts, reports, exports and other adapters still require a precision review.
- Phase D items 20–22, partial: removed the hidden 1,000 TRY cap and unsupported P/E controls. Empty bounds and reset are unrestricted. A legacy P/E URL falls back to default. Exact 9.99/10/10.01 and exclusive 15% boundaries tested. The reported historical 99.99% incident was not reproduced against original provider observations.
- Verification: targeted 35/35, full Windows 184/184, typecheck, semantic lint (one existing warning), build, smoke (15 pages/46 assets), headless chart at 1440/1280/390 px and headless 390 px screener filter/reset/legacy URL/boundary checks. Route tree bytes unchanged. Browser tests used synthetic provider observations.

- Phase E item 29, partial: five-session walk-forward retains its past-only predictor input and naive last-close comparison. The chronologically reserved final 20% is reported separately, omitting origins that cross its boundary and withholding metrics below three matured non-overlapping targets. User-entered commission and slippage apply per side, half the spread per side. Gross results remain visible and net results identify their inputs. This is a fixed-model historical simulation, without validated market costs, point-in-time universe, corporate actions, final model selection or calibrated confidence.
- Windows targeted backtest 9/9 and full suite 187/187. Typecheck, semantic lint (one existing warning), build and smoke passed. The generated route tree bytes remain unchanged.
