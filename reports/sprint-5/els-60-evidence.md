# ELS-60 live overview verification

Owner: Hussein Chreif. Named human reviewer: Mostafa Younes (`younes285`). Implementation base: merged ELS-56 `144890c86780ca3e30ab4c5dbec7bcd101470887`. The owner approved the implementation plan in chat before source changes. This evidence records automated verification and visual inspection, not a human PR approval.

## Delivered behavior

The overview reads the complete validated equipment, loan and authoritative overdue arrays independently. Available, active and overdue totals never use preview lengths. Recent borrowing records use the five highest exact numeric IDs, including returned history; follow-up uses the five earliest overdue due dates. One bounded lookup resolves visible borrowers. Failed or missing names are explicit, while valid loan information remains usable. Empty results show zero; failed sources show Unavailable. No chart, trend or audit event is invented.

Manual refresh, visible-window focus, 30-second visible polling, shared cache invalidation and the next Beirut calendar-day boundary trigger fresh reads. Each panel reports its own freshness. AbortSignal and shared revision/authentication guards reject late responses; sign-out and 401 remove the private overview. These are independent API snapshots, not one atomic snapshot.

Scoped responsive styling, restrained entrance/count-change motion, reduced-motion behavior, meaningful text/icons and exact filter links implement the approved design. The Borrow equipment link deliberately hands off to `/loans?action=borrow`, with a visible statement that the ELS-59 form is not available yet. Other destination workspaces remain parallel owners' scope. See the [handoff](../../docs/frontend/els-60-overview-handoff.md) for data sources, links and refresh policy.

## Environment and commands

Windows PowerShell; Java 17.0.12; Maven Wrapper 3.9.11; Node 24.22.3; locked frontend packages; PostgreSQL 17.5-alpine from the local Docker cache. Browser engines: Chrome 158.0.8127.37 and Playwright Firefox 159.0. Disposable database/staff secrets existed only in process environment. No dependency, migration, backend endpoint or backend rule was changed.

From `frontend`, using the supported Node executable rather than the machine's older default Node:

```powershell
& $reviewNode node_modules/typescript/bin/tsc -b
& $reviewNode node_modules/vitest/vitest.mjs run
& $reviewNode node_modules/vite/bin/vite.js build
$env:ELS_BROWSER_CHANNEL = 'chrome'
& $reviewNode node_modules/@playwright/test/cli.js test --reporter=line
```

From the checkout, with JAVA_HOME pointing to JDK 17 and isolated ELS_TEST_DB variables:

```powershell
.\mvnw.cmd -o --batch-mode --no-transfer-progress verify
.\mvnw.cmd -o --batch-mode --no-transfer-progress -Pdatabase-test verify
.\tools\validation\run-browser-boundary.ps1 -NodeExe $reviewNode -JavaHome $env:JAVA_HOME -BrowserCache $browserCache
python -B -m unittest discover -s tools/release -p 'test_*.py'
python -B -m unittest discover -s tools/demo -p 'test_*.py'
git diff --check
```

| Check | Observed final result |
| --- | --- |
| TypeScript and Vite | Passed; initial entry JS 106.13 kB gzip, lazy overview JS 3.95 kB gzip and overview CSS 1.67 kB gzip. These are build sizes, not production latency or Lighthouse scores. |
| Vitest | 59 passed across eight files: 44 existing and 15 new overview cases. Covers full totals, exact-ID sorting, bounded lookup, failed/missing names, independent sections, empty state, cancellation, refresh/invalidation and winter/summer Beirut midnight scheduling. |
| Intercepted Chrome suite | 11 passed without snapshot updates after inspecting intentional baseline changes at 360/768/1440px. Includes retained dialog/focus checks in a test-only component gallery. This suite does not prove backend behavior. |
| Real browser/proxy/Spring/PostgreSQL suite | 14 passed: seven in Chrome and seven in Firefox. Four added overview cases plus ten retained client/security cases. Controlled error responses are explicitly injected only in the fault case. |
| Default Maven profile | 200 unit/controller tests, zero failures/errors/skips; BUILD SUCCESS. |
| Database Maven profile | 200 unit/controller plus 200 PostgreSQL integration tests, zero failures/errors/skips; BUILD SUCCESS. |
| Release guards | 10 passed. |
| Demonstration helper guards | 15 passed. |

The Maven database used an owned `els60-unit-db` container and `els60_test` database on loopback 15460. The real browser helper owned a fresh `els_pr32_browser` database on 15432, application 18132, Vite 14132 and controlled attack origin 14133. The helper's legacy ELS-56 resource naming is unchanged. It stops only its own resources and restores environment values; tests clean only their synthetic fixture rows. Browser traces/videos are disabled.

## Independent real-data oracle

The overview fixture contains four items, one returned loan, one active loan due today and one active overdue loan. Its business day comes from PostgreSQL in Asia/Beirut. Independent SQL counts initially equal available/active/overdue = 2/2/1. After returning the overdue loan through the actual shared client, SQL and overview equal 3/1/0. After borrowing the free projector, they equal 2/2/0. Due-today and returned records never enter overdue follow-up. The newly created projector loan sorts first even with an earlier historical borrowing date.

Exact borrower ID `9223372036854775807` and equipment IDs above JavaScript's safe integer limit remain exact through lookup, links and writes. Real browser checks verify the bounded lookup, filtered available link and Back refresh, keyboard Borrow navigation, no horizontal overflow, mobile focus visibility above fixed navigation and reduced-motion animation removal. A controlled overdue HTTP 500 produces Unavailable while other live sections remain usable. A subsequent malformed 401 clears private DOM; independent SQL counts remain unchanged by those read failures.

Six real-data screenshots were inspected, covering both engines at 360/768/1440px: [Chrome desktop](els-60-chrome-real-1440.png), [tablet](els-60-chrome-real-768.png), [mobile](els-60-chrome-real-360.png), [Firefox desktop](els-60-firefox-real-1440.png), [tablet](els-60-firefox-real-768.png), [mobile](els-60-firefox-real-360.png). Business dates displayed in the synthetic UI are fixture values. The fixed bottom navigation remains viewport-fixed in full-page captures; keyboard checks scroll focused controls into view.

## Failures and corrections

The initial TypeScript run rejected an incomplete fake equipment fixture; it was replaced with a complete DTO fixture. An initial component assertion matched two legitimate appearances of the same item; it now checks the expected two rows. An early intercepted shell run did not cover the slash-containing overdue URL and reached the unavailable proxy; an explicit overdue route fixture corrected that gap. Screenshot baselines were intentionally regenerated for the implemented overview, visually inspected and then verified without updates. Final reruns passed; assertions were not disabled.

## Review boundary

The PR is the source-revision and latest-head CI record. The existing CI verifies backend/database, helpers, source candidate and packaged backend acceptance; frontend checks above were executed locally and are not represented as CI frontend coverage. Production same-origin SPA packaging belongs to ELS-63 and broader accessibility/performance acceptance to ELS-64. No production release, instructor submission, team meeting, actual effort or human PR acceptance is asserted here. Backend dependency/source inventories remain unchanged; the frontend delivery owner must reconcile the final integrated artifact. `Subject/` and the original assignment were untouched.
