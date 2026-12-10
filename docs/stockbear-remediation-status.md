# StockBear remediation progress

Baseline: `58b2c07` (`main`, clean at start). Source: `stockbear-brief/IMPLEMENTATION.md`, supplied in the session as `C:\Users\Baran\AppData\Local\Temp\IMPLEMENTATION.md`.

## Verified baseline

- `npm ci` completed from the committed lockfile. npm reported 7 low-severity audit findings; no dependency changes were made. Two install scripts (`core-js`, `esbuild`) were not approved by npm's script policy.
- `npx tsc --noEmit`: passed.
- `npm run lint:check`: passed with one existing `react-hooks/exhaustive-deps` warning in `src/routes/piyasa.tsx`.
- `npm run build`: passed.
- `npm run smoke`: passed, covering health methods, 15 routes, 44 assets, 404 and retired service worker.
- `npx vitest run --exclude src/lib/__tests__/catalog.test.ts`: 137 tests passed.
- Full `npm test`: 140 passed, 2 failed because the catalog publisher invokes the Unix `flock` executable, which is unavailable on this Windows host. Both failures are environment-dependent catalog publish/recovery tests. No tests were skipped in the full run.
- Live quote freshness, entitlement, and true end-to-end market behavior were not verified. Do not treat catalog seed metadata or mockups as production quotes.

## Roadmap status

| Phase | Status | Evidence / blocker | Next task |
| --- | --- | --- | --- |
| A. Financial precision and market data | IN PROGRESS | Existing `AUDIT_FIXES.md` covers provider timestamps, partial failures and portfolio currency guardrails. Decimal-safe financial boundaries and volume display acceptance remain unverified. | Inspect and fix exact arithmetic/round-trip paths with fixtures. |
| B. Session calendar and numerical correctness | BLOCKED / PARTIAL | Existing session-return tests cover six closes for five sessions. No authoritative BIST full/half-day calendar source or verified 2027 coverage is present. | Recheck authoritative calendar availability before adding dates. |
| C. Indicator engine | IN PROGRESS | Fixed MACD signal initialization to use valid MACD values only. Focused tests 42/42 pass; full non-catalog regression, typecheck and build pass. | Add required indicator fixture/parity checks without changing unvalidated signal weights. |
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

- Pending local checkpoint: Phase C MACD warmup correction plus this tracker.
- Remote push, merge, production mutation and deployment are out of scope.
