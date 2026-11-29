# Consolidated frontend and delivery evidence

Owner: Hussein Chreif. Named human reviewer: Hussein Chalhoub (`husseinchalhoubb`). Branch: ELS-67-complete-staff-release. Base: merged team delivery `d6ecc72`. The lead authorized one card/branch for the remaining work, then explicitly chose to retain ELS-59/61/62/64/65/66 as superseded. Their acceptance criteria remain archived in ELS-67; originals were labeled/renamed and moved outside the active sprint. Aggregate 24 points carry prior relative scope, not hours. No original issue was deleted. Browser deletion was abandoned after computer control could not establish the current Windows browser URL; the lead's later instruction retains the issues.

## Implementation and acceptance mapping

| Preserved scope | Source and observable checks |
| --- | --- |
| ELS-59 borrowing/return | LoanDesk, BorrowForm, ReturnForm and model/read modules. Selection, fresh review and explicit confirmation; exact IDs/calendar dates; due-after-borrow, return-on/after-borrow; future dates allowed. Unit and real packaged two-client checks prove one active loan and a preserved first return. |
| ELS-59 recovery | Pending/uncertain drafts remain stable, ordinary drafts can be discarded, uncertain drafts require committed-history verification. Controlled response loss commits once, retains/reopens the draft and verifies without replay; malformed 401 clears access. |
| ELS-61 history | Server equipment/student AND filters, valid unknown-reference empty result, authoritative overdue membership, due-today/returned exclusions, exact references, stable local status/item/date sort/search and 20-record pages. One bounded lookup per visible page; no per-row request loop. |
| ELS-62 polish | Shared native-dialog height/scroll, focus margins above mobile navigation, consistent 160-180ms feedback and reduced-motion overrides. Stable real UI captures, visible labels/statuses and retained keyboard/focus checks. |
| ELS-64 technical acceptance | Real packaged UI/API/PostgreSQL, Chrome and Firefox; persisted full workflows, two-client conflicts, unknown outcomes, auth loss, large references, axe and responsive checks. Strict frontend checks, both Maven profiles, helpers/source guards and CI. |
| ELS-64 human acceptance | Actual member usability observations and complete frontend keyboard/manual acceptance remain human checks. Automated focus/dialog and axe evidence does not invent member feedback or certify WCAG compliance. |
| ELS-65 documentation | Updated requirements/design/maintenance, staff guide, canonical report, demo handoff and inspected PDF. Current effort/rehearsal/peer acceptance are distinct from historical confirmed backend records. |
| ELS-66 delivery | Moodle channel and one final-report PDF plus GitHub repository confirmed by the lead. Candidate source/PDF preparation is implemented; instructor access, final reviewed selection, actual upload and receipt remain external human actions. |

The browser adds no backend endpoint, migration, dependency or business rule. It uses the accepted typed client, authenticated API DTOs and invalidation conventions. Equipment drill-down now consumes its exact linked item. Overview links to the delivered borrowing form and no longer claims it is pending. Services/transactions, Flyway and PostgreSQL constraints remain unchanged.

## Environment and executed checks

Windows PowerShell, JDK 17, Maven Wrapper 3.9.11, supported Node 24.22.3, locked production/frontend packages, PostgreSQL 17.5-alpine and the actual same-origin Docker image. Installed Chrome/Playwright Firefox versions are recorded in the sanitized audit JSON files. Temporary audit-only tools: Lighthouse 13.6.0 and axe-core 4.14.1 under ignored target/audit; application dependencies/lockfile are unchanged. CI installs the pinned axe tool and both browser engines for the packaged suite.

| Check | Observed result |
| --- | --- |
| Strict TypeScript, unused locals/parameters and fallthrough checks | Passed. |
| Vitest | 84 passed across twelve files: existing 73 plus eleven meaningful loan model/form/history regressions. |
| Production Vite build | Passed. Local initial entry JS 107.46 kB gzip; loan feature JS 7.23 kB gzip. |
| Intercepted browser/visual suite | 17 passed without snapshot updates after inspecting the intentional overview text/style baselines. These controlled responses are not backend proof. |
| Packaged browser suite | 16 passed: eight cases in Chrome and eight in Firefox, without a Vite server. All mutations/read state use the real Spring/PostgreSQL package except explicitly controlled loss/401 faults. |
| Targeted stable-layout rerun | Two packaged layout/accessibility cases passed, one per engine. Waits for real borrower labels avoid capturing a transient loading illustration. |
| axe page checks | Twelve screen/width scans per engine, zero violations for the declared WCAG 2 A/AA, 2.1 AA and 2.2 AA tags. Real data, four workspaces and 360/768/1440 widths. This is scoped automated evidence. |
| Lighthouse navigation | Three local desktop-simulated public sign-in runs; median Performance 100, Accessibility 100, CLS 0. |
| Lighthouse authenticated snapshots | Overview, Equipment, Students and Loans each Accessibility 100. Snapshots retain tab-memory sign-in and do not claim private-screen navigation performance. |
| Default Maven profile | 200 unit/controller tests, zero failures/errors/skips; BUILD SUCCESS. |
| PostgreSQL Maven profile | 200 unit/controller plus 201 PostgreSQL integration tests, zero failures/errors/skips; BUILD SUCCESS. |
| Delivery helper/source guards | 15 helper and 10 source-release guard tests passed. |
| Final report PDF | Fifteen pages rendered from the canonical Markdown with architecture, class/association and sequence models, engineering traceability and real UI illustrations. Pages were rendered to PNG and visually inspected; links/text/source hash and absence of execution-date metadata checked. |

Commands from frontend used the supported Node executable for `node_modules/typescript/bin/tsc -p tsconfig.app.json --noUnusedLocals --noUnusedParameters --noFallthroughCasesInSwitch`, `node_modules/vitest/vitest.mjs run`, `node_modules/vite/bin/vite.js build` and `node_modules/@playwright/test/cli.js test --reporter=line`. Visual baselines were intentionally updated once and then checked without updates.

Repository commands:

```powershell
.\mvnw.cmd -o --batch-mode --no-transfer-progress verify
.\mvnw.cmd -o --batch-mode --no-transfer-progress -Pdatabase-test verify
docker build --progress=plain -t els67-release .
.\tools\validation\run-packaged-browser-smoke.ps1 -NodeExe $reviewNode -Image els67-release -Port 18167 -BrowserChannel chrome -EvidencePath target/els67-packaged-results.json
.\tools\validation\run-packaged-browser-smoke.ps1 -NodeExe $reviewNode -Image els67-release -Port 18167 -BrowserChannel chrome -EvidencePath target/els67-lighthouse-results.json -AuditScript tools/validation/audit-frontend.mjs -AuditOnly
python -B tools/demo/test_demo_helpers.py
python -B tools/release/test_prepare_submission.py
python tools/release/render-final-report.py
git diff --check
```

Set the browser cache to the installed Playwright cache for local Firefox. Temporary audit installation uses supported Node/npm with `install --prefix target/audit --no-save --package-lock=false --no-audit --no-fund lighthouse@13.6.0 axe-core@4.14.1`. AuditOnly explicitly records that the browser suite was not executed in that invocation. Grep is an explicit targeted-retest option; ordinary CI uses the complete default suite. No failed/filtered audit run is represented as a full-suite pass.

Maven used a task-owned PostgreSQL database ending in `_test`, on loopback 15467, with private process-only credentials. Packaged acceptance used an unused owned network/database/application on loopback 18167 and private synthetic staff credentials; its helper restores environment values and removes its own containers/network. Test SQL cleanup is restricted to the suite's synthetic prefixes. Traces/videos are disabled, screenshots contain synthetic records and retained summaries omit headers/passwords/HTML.

## Independent oracles and measurements

The packaged UI registers/edits a borrower, creates normalized equipment, borrows after review, records a future valid return and reborrows. SQL verifies exact normalized values, original history and `2 total / 1 active` after reborrow. Two real browser contexts review the same available item; one confirms and the other receives EQUIPMENT_UNAVAILABLE with retained dates. SQL shows one active loan. Both then open a return; the second cannot overwrite the first date and verifies that committed date.

A controlled lost response relays one real committed borrowing then drops the response. Double confirmation sends one write; the uncertain draft cannot be discarded, survives dialog close/reopen and is read-verified without replay. A subsequent malformed 401 removes private DOM/storage access without changing SQL counts. Precision fixtures use signed-64-bit IDs above JavaScript's safe integer limit, due-today/overdue/returned states and exact AND links; unknown valid references return empty history.

The actual served initial JS gzip was 106,294 bytes, below 250 KiB. Lighthouse's declared local desktop simulation uses 1440x900, 40 ms RTT, 10,240 Kbps and CPU slowdown 1. See [sanitized Lighthouse results](els-67-lighthouse-summary.json), [Chrome axe results](els-67-accessibility-chrome-packaged.json) and [Firefox axe results](els-67-accessibility-firefox-packaged.json). These are measured local profiles, not remote latency or a WCAG certificate.

The prior [overview capture](els-60-chrome-real-1440.png) and current [overview](els67-layouts/overview-1440-chrome-packaged.png) show the before/after handoff wording and cohesive layout. Synthetic business states differ, so the images are not a comparable performance experiment. Current [desktop history](els67-layouts/loans-1440-chrome-packaged.png), [mobile history](els67-layouts/loans-360-chrome-packaged.png), [tablet equipment](els67-layouts/equipment-768-firefox-packaged.png) and [mobile Students](els67-layouts/students-360-firefox-packaged.png) were inspected.

## Corrections and limits

The first compilation found an unclosed JSX fragment in a history date row; it was corrected before tests. The first Lighthouse phase attempted to type before SPA readiness; the explicit readiness wait fixed it, and the audit-only rerun passed. The full 16 browser cases had already passed in that combined invocation; its aggregate runner failure is not hidden. An additional targeted layout rerun waits for reference names before retaining screenshots. No assertion, backend date rule, security check or concurrency oracle was disabled.

Current frontend member effort, attributed usability observations and rehearsal were not supplied. The report preserves historical confirmed records while making these new gates explicit. Moodle's official deadline time, intended instructor access and actual submission receipt remain unconfirmed. The single PR requests Chalhoub and records exact final-head CI/source export separately. No self-approval, self-merge, automatic sprint closure, actual submission or invented human record is claimed. Subject and private user environment files were untouched.

## PR validation correction

The first PR CI run at 321e818 passed frontend compilation/tests, PostgreSQL tests, helper/source guards and the Docker build, then reported 15 of 16 packaged browser cases passing. Chromium's desktop Equipment accessibility scan found a color-contrast violation on the old/new active sidebar links during navigation. Navigation had an animated background but an immediate foreground change, allowing transient low-contrast combinations. Navigation now changes its foreground and background together without a transition; button feedback remains animated. The packaged regression checks that navigation has no transition even when reduced motion is not requested, while retaining every axe assertion. Strict TypeScript and all 84 frontend tests passed again. The corrected image is checked with the complete packaged suite; final PR CI is recorded in the PR/Jira handoff rather than inferred from these local checks. The report's earlier measured profiles remain scoped to the recorded local runs; this correction preserves the stable layout and report source.

The complete corrected-image rerun passed all 16 packaged checks across Chrome and Firefox, including the 24 unchanged axe assertions and the added normal-motion transition regression. Its served initial JavaScript gzip was 106,291 bytes. Retained per-engine accessibility summaries were refreshed from that rerun.

Subsequent ELS-69 investigation supersedes the earlier transition-only explanation: the audit readiness check could accept Overview's shared camera heading before Equipment navigation committed. The original successful runs above remain historical observations; they did not establish that the intermittent failure was eliminated. See [the deterministic readiness regression and correction](els-69-evidence.md).
