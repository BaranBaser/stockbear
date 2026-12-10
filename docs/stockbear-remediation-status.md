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
| A. Financial precision and market data | IN PROGRESS | Existing `AUDIT_FIXES.md` covers provider timestamps, partial failures and portfolio currency guardrails. New timestamp validation rejects future quotes and excludes future candles. `percentChange` uses BigInt decimal arithmetic and half-away rounding to 8 decimal places for quote/session returns. Share volumes now use full lots below 1m and nearest 0.1m half-up at/above 1m across home, market, screener, analysis and watchlist. Decimal-string API boundaries, financial totals, CSV/PDF/PNG round-trips and licensed 50-symbol data checks remain unverified. | Extend exact arithmetic to financial totals/export with manual fixtures. |
| B. Session calendar and numerical correctness | BLOCKED / PARTIAL | Existing session-return tests cover six closes for five sessions. No authoritative BIST full/half-day calendar source or verified 2027 coverage is present. | Recheck authoritative calendar availability before adding dates. |
| C. Indicator engine | IN PROGRESS | MACD signal EMA now starts from valid MACD values. Stochastic preserves zero and reports flat/insufficient inputs as unavailable, without scoring unavailable values. Targeted tests passed; final non-catalog regression 140 passed; typecheck, build, smoke and semantic lint passed. No new regressions observed. | Add required indicator fixture/parity checks without changing unvalidated signal weights. |
| D. Chart Studio, drawings, pings and screener | NOT STARTED | Existing routes/components are present. UI reference files were not opened outside a UI phase. | Review existing behavior before targeted fixes. |
| E. Signal intelligence and session replay | NOT STARTED | Existing signal and replay behavior needs acceptance-test reconciliation. | Audit point-in-time inputs and rule/version evidence. |
| F. Forecast validation and backtesting | NOT STARTED | Existing backtest implementation/tests are present; roadmap-specific acceptance remains unverified. | Inspect walk-forward boundaries and baseline metrics. |
| G. Account sync, alarms, portfolio and reports | PARTIAL | Local account notices, alarms and currency safeguards are covered by existing tests. User sync/RLS, two-account isolation and closed-tab alert delivery are unverified or infrastructure-blocked. | Trace current auth/storage ownership and keep unsupported delivery labeled BLOCKED. |
| H. Responsive UX, content and release readiness | NOT STARTED | Build smoke passes. No before/after UI screenshots taken. No real-data BIST 3-symbol or 50-symbol regression run. | Enter UI phase only after reviewing references and identify safe synthetic-fixture route. |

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
- Phase D–H acceptance reconciliation remains incomplete. External blockers include official BIST calendar/data entitlement, licensed real-market validation, actual two-account/device synchronization and background delivery, and real-user beta. No production/deployment claims.
- UI screenshots/references have not been reviewed because no UI-phase changes have been made yet.
