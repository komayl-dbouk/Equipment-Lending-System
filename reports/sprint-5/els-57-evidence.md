# ELS-57 equipment workspace evidence

## Source and scope

- Base fetched from `origin/main`: `144890c86780ca3e30ab4c5dbec7bcd101470887` (merged ELS-56 PR #32). Work branch: `ELS-57-equipment-workspace`. ELS-57 was moved from To Do to In Progress after the owner approved the source-grounded plan.
- [ELS-57](https://equipment-lending-system.atlassian.net/browse/ELS-57) depends on ELS-56, whose live Jira status is Done and whose merge is present in the fetched main commit. ELS-58 and ELS-63 are parallel work, not scope owned here.
- The feature uses the existing staff-protected `/api/equipment` and selected-item `/api/loans?equipmentId=` endpoints. No backend route, migration, credential model, loan form, student route or packaging change was made.

## Implemented behavior and independent oracles

The equipment route presents a complete, size-bounded authenticated snapshot with deterministic local name/code/ID order, local text/category/availability filtering and 12-item pages. The UI explicitly says these controls act on loaded data; an oversized, malformed or failed read is unavailable rather than zero inventory. Availability is the server response, not a persisted client flag. The catalogue uses project-authored inline SVG category illustrations, labelled as illustrations rather than item photos.

Create and replacement edit use the shared lossless API client and Equipment validator. Raw maxima are checked without imposing a new category vocabulary or inventory-code pattern. The server response supplies normalized values. Drafts and filters remain after validation, duplicate-code, network and conflict failures. Unknown write outcomes disable resubmission and offer a new authoritative read; no automatic replay occurs. Delete confirms the specific item, reads only its selected-item history, requires an actual empty 204 response, and leaves history-protected items intact. A history race is delegated to the server's authoritative 409.

Focused oracles are in `frontend/src/features/equipment/EquipmentWorkspace.test.tsx`, `frontend/src/shared/api/client.test.ts`, and `frontend/browser/equipment-real.spec.ts`. The real-browser suite is designed to assert SQL-stored normalized values, stable IDs, nullable description, duplicate-code draft retention, active and returned history, race protection, exact high-ID URLs and response tokens, committed-but-lost responses, pagination, stale reads, access/read failures, hostile literal text, keyboard focus and 360/768/1440px layout. These are test definitions, not a claim that they passed.

## Observed verification

| Check | Result |
| --- | --- |
| `git fetch origin main`, status and base inspection | Succeeded; fetched main was the ELS-56 merge above and worktree was clean before edits. |
| `node --version` | `v24.20.0`, within the frontend package's supported engine range. |
| `npm.cmd ci --include=optional --no-audit --cache ..\target\els57-npm-cache --prefer-offline --fetch-retries=0 --fetch-timeout=900000` | Passed; 104 packages. The initial sandbox/cache install failed, registry retries timed out, and `--omit=peer` omitted Testing Library's peer. The final full lockfile install included native Windows and peer packages. No package or lockfile edit. |
| `npm.cmd run build` at final source | Passed after the corrected install: Vite 8.4 built 133 modules; lazy equipment chunk 13.16 kB / 4.56 kB gzip, initial JS 107.08 kB gzip. An earlier build failed before compilation because npm had omitted native TypeScript packages. |
| `npm.cmd run test` | Passed: 7 files, 47 tests. |
| `ELS_BROWSER_REUSE_SERVER=1; npm.cmd run browser:test -- --reporter=line` with a task-owned local Vite server | Passed: 11/11 shell browser tests, exit 0. The separately started server was stopped. A default web-server run completed assertion lines but hung on Windows during teardown; its process was interrupted, not counted as a pass. |
| `mvnw.cmd verify` with Java 17 | Passed; 200 tests, zero failures/errors/skips. |
| `mvnw.cmd -Pdatabase-test verify` against task-owned `els57-tests` PostgreSQL 17.5 on port 15433 | Passed; 200 unit/controller and 200 integration tests, zero failures/errors/skips. The task-owned container and network were removed afterward. Port 5433 belonged to an unrelated container and was not touched. |
| `run-browser-boundary.ps1` with `ELS_REAL_BROWSER_PROJECT=chrome-real` against fresh task-owned PostgreSQL 17.5 and the packaged JAR | Passed at final source: 15/15 real Chrome browser/API/SQL tests, exit 0; disposable app/database were stopped and removed. The focused create/filter/edit/delete and null-origin checks also passed 1/1 each during correction. |
| Real viewport captures | Chrome 360px, 768px and 1440px screenshots in ignored `target/els57-*-chrome-real.png` were visually inspected. No horizontal overflow was observed; hostile markup rendered as literal text. These files are local evidence, not committed binaries. |

Corrections were recorded rather than discarded: the first isolated Chrome run passed 12/15; a test selector matched two error messages and a UI summary-focus effect overrode the invalid field's focus. The next full run passed 14/15 after those fixes but a filter test used a label locator that did not resolve the present combobox. The inherited null-origin iframe test timed out intermittently, including once at 60 seconds; waiting for the sandboxed form and explicitly submitting it stabilized that check without changing its 403/origin/SQL assertions. A concurrent task-owned Vite server caused a separate no-assertion project-lock failure; it was stopped before the clean rerun. The Windows PowerShell health probe required `-UseBasicParsing` and a longer cold-start window; its first failure was not a backend failure. All task-owned containers were removed after attempts. Firefox could not be verified: its browser download stalled and was stopped. The existing GitHub workflow runs backend/package/release checks; it does not prove the new frontend suite.

## Pull request and CI handoff

- PR [#36](https://github.com/komayl-dbouk/Equipment-Lending-System/pull/36) targets `main` from `ELS-57-equipment-workspace`. Its initial source head is `4446be2f3ae64f56bbb0e020454c8ecc73130125`; GitHub confirmed `MaxHusseinChreif` as a requested reviewer. This is a request, not a human review or approval.
- On that initial head, GitHub Actions run `46204864056` / `Java and PostgreSQL verification` was **in progress** when checked. Its unit/integration, delivery helper, source candidate, image and packaged Docker steps reported success; requirement-scoped release acceptance was still running. No whole-run success was claimed. This documentation follow-up changes the PR head, so its CI must be checked separately before Jira review transition.
- This workflow has no frontend job; the 47 unit/component, 11 shell browser and 15 real Chrome/SQL assertions above are local results only. Firefox and human review remain outstanding.

## Integration handoff

- Route entrypoint `frontend/src/routes/Equipment.tsx` exports the equipment workspace. `EquipmentWorkspace.tsx` exports its raw-boundary validator for focused tests; `equipment.css` is feature-scoped. Existing `equipment`, `equipmentList`, `loanList` and `noContent` validators stay in the ELS-56 shared API boundary.
- Inventory cache key: `equipment:list`; mounted read query key: `equipment:workspace`; selected history query key: `equipment:selected-history`. Create, edit, delete and uncertain writes invalidate equipment/overview plus shared domain prefixes. Borrow/return invalidation from ELS-56 already includes `equipment:`, so navigating to this route or focusing after a stale read refreshes server-derived availability. Manual Refresh keeps the current filters.
- A narrow shared-client `expectedStatus` option was added because an empty body alone cannot prove the required 204 deletion. It treats a mismatched successful status as an uncertain write, never a false success. This is the only shared-source modification and should be reviewed with ELS-56 ownership in mind.
- Equipment and loan arrays remain unbounded server endpoints behind the existing 1 MiB client cap. An incomplete/oversized snapshot cannot be searched or counted as a global total. ELS-63 owns distribution/source inventory and same-origin packaging; it must include this feature source when its policy lands. ELS-59 owns borrowing/return forms; this route offers no working loan action.


## Current-main review and corrections

The review integrated main at `8b0aee4`, retained the dashboard and resolved both Playwright configuration conflicts. The catalogue now consumes the dashboard's exact `available=true` filter and preserves it while fresh loan invalidation updates availability. Forced reads bypass stale cached values, superseded/unmounted reads are aborted, and shared invalidation refreshes the active workspace. Pending/uncertain drafts cannot change underneath a submitted write; an unexpected response identity also requires verification instead of enabling another save. Field-error focus runs after the pending controls are enabled, fixing a Firefox timing failure. Mobile item controls have scroll margins above the fixed navigation.

The shared test runner/configuration preserves TestConfig, Grep, both engines and all applicable real suites. Intercepted tests exclude credentialed package tests; the overview test reuses the shared SQL transport. No backend route, schema or business rule changed.

Final observed checks: 62 unit/component tests; TypeScript and Vite build; 11 intercepted shell/browser checks; 36 real Chrome/Firefox browser/API/PostgreSQL cases (22 equipment cases plus 14 retained overview/security cases). Both Maven profiles passed: 200 unit/controller and 200 PostgreSQL integration tests, zero failures/errors/skips. The same shared helper/release guards passed 15 and 10 cases in the release review. Initial JavaScript gzip is 107.39 kB. Real mobile and desktop screenshots were visually inspected; synthetic HTML-like text stayed text.

Commands used the supported Node 24 executable for tsc/vitest/Vite/Playwright, the owned `run-browser-boundary.ps1` setup with JDK 17 and the installed Chrome/Firefox cache, and both offline Maven verification profiles. Database fixtures used PostgreSQL 17.5. No private environment file was modified. The original evidence's Firefox limitation is superseded by the executed two-engine review.

Failures were retained in ignored diagnostic logs: the first extended run passed 33/36, exposing the Firefox focus timing issue and an overly literal label locator in the new filter test. The locator now uses the visible combobox's accessible role/name; the filter behavior and assertions remain checked. After correction all 36 passed. An overlapping controlled/browser Vite invocation was correctly rejected by Vite's project lock; the final controlled suite ran after the real runner stopped and passed 11/11. No lock bypass or assertion disabling was used. The database safety guard also rejected the reviewer's first non-test-suffixed database names; corrected isolated `_test` names passed.

Final source/CI links are recorded in the PR. Automated verification does not constitute human approval or merge. ELS-59 lending forms, ELS-61 history desk and final ELS-64 acceptance remain separate work. Subject/ was untouched.
