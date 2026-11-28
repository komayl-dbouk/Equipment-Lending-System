# ELS-53 design and kickoff evidence

Owner: Hussein Chreif. Requested human reviewer: Komayl Dbouk. Branch: `ELS-53-frontend-blueprint`, from merged main `52ed43d61b884f9300749b7c44484d44499b0f3d`. [Blueprint](../../docs/frontend/README.md), [ADR](../../docs/decisions/004-frontend-delivery-and-browser-access.md), [API/component contract](../../docs/frontend/api-and-component-contract.md), [acceptance matrix](../../docs/frontend/acceptance-matrix.md) and [structured observations](els-53-blueprint-validation.json) are the handoff.

## Actual Jira reconciliation

- The project lead authorized the proposed next action, including Sprint 4 handoff reconciliation and ELS-53 preparation. PR #28 is merged as `52ed43d`; the actual GitHub review list records Mostafa Younes approval on final head `22e5dd5`. Its premerge CI passed; an attempted merged-main CI lookup timed out and is not represented as a verified merged-run result.
- Remaining instructor access, official destination/format/time, final candidate regeneration and actual submission/receipt were transferred intact to open [ELS-66](https://equipment-lending-system.atlassian.net/browse/ELS-66), assigned to Chreif, related to ELS-50 and kept outside Sprint 4 engineering completion. ELS-50's original description is preserved with an explicit scope-split addendum; no submission/access/receipt is invented.
- ELS-50 moved to Done for the accepted engineering handoff. Sprint 4 closed; Sprint 5 started for the requested two-day cadence. Dates live in Jira metadata, not authored document stamps. ELS-53 moved to In Progress. The 13-card/63-point backlog remains ordered planned scope, not a verified two-day throughput guarantee. Existing owners/points/reviewers/criteria and blocking links were retained; stale “future sprint” wording was aligned with the actual active sprint.

## Observed local design validation

| Check | Command / environment | Observed scope |
| --- | --- | --- |
| JavaScript syntax | Bundled Node `--check docs/frontend/prototype/app.js` | Passed for the buildless specimen. No React/Vite application or dependency installation is claimed. |
| Browser specimen | `node tools/frontend/check_blueprint.mjs`, bundled Playwright via `ELS_BROWSER_MODULES`, installed Edge channel via `ELS_BROWSER_CHANNEL=msedge` | **27 checks passed**, actual Chromium engine version in structured results. All five key routes fit 360/768/1440px; desktop/mobile screens, four states and borrow review were captured as 20 screenshots. |
| Interaction oracles | Same browser run, synthetic in-memory fixtures | Borrow validates date order and preserves Back-step dates; decimal IDs beyond safe-integer and signed-64-bit maximum survive selection; return preserves filtered history; duplicate email is rejected; text containing an image/onerror payload is rendered as text; active/returned history protects deletion and unused-item confirmation works. |
| Keyboard/reduced motion | Native dialog plus scoped cycle handling; reduced-motion browser context | Modal Tab cycle, Escape and return focus passed. Nonessential transitions disabled. These are selected observations, not a full manual keyboard/screen-reader audit. |
| Request/storage boundary | Browser page request events plus storage reads | No page API/external requests, local/session storage writes or JavaScript/console errors. No real staff credential or database is used. This does not prove production authentication or persistent state. |
| Contrast | Relative sRGB luminance on eight declared token pairs | All text pairs >=4.5:1 and tested boundary/focus pairs >=3:1; exact ratios recorded. This is token math, not computed-style coverage or WCAG certification. |

Reproduce preview with the README's loopback server command. For browser checks, set `ELS_BROWSER_MODULES` to an existing Node modules directory containing Playwright and `ELS_BROWSER_CHANNEL` to an installed supported channel if bundled browser binaries are absent. Use an isolated browser profile, no real credentials and the task-owned loopback URL. No browser/dependency download was needed for the passing run.

## Failures and corrections retained

An initial PowerShell directory-creation invocation used positional arguments incorrectly; explicit `-Path` arrays corrected setup. Default Playwright headless-shell binaries were absent; the already installed Edge Chromium channel was used. A sandbox-local server was unreachable from the elevated browser; it was stopped and a task-owned host-loopback server used. An ambiguous “Record return” test locator matched the background action and modal submit; scoping to the dialog corrected the test. The real focus-cycle assertion then exposed a dialog keyboard issue; initial heading focus and explicit Tab boundary handling corrected it, and the full suite passed. A patch context mismatch made no source change; the intended styling edit was applied to the actual file. No failed attempt is counted as a pass.

## Acceptance boundary and handoff

The prototype and screenshots are high-fidelity synthetic design assets. Existing Java/controllers/security/migrations/dependencies are unchanged. Real search/batch APIs, lossless wire adapter, Origin/Fetch Metadata hardening, React build, same-origin packaging, PostgreSQL mutation proofs, Firefox/manual accessibility and production performance measurements belong to ELS-54 onward and remain unclaimed. The current design/security decisions and budgets are proposed for Komayl/lead human review; no concrete design approval or card Done is fabricated. Retain the six ELS-53 criteria mapping in the blueprint and implement [WEB01–WEB16](../../docs/frontend/acceptance-matrix.md) on actual production integrations later.
