# ELS-58 Student directory evidence

Owner: Mostafa Younes. Required reviewer: komayl-dbouk. [Jira ELS-58](https://equipment-lending-system.atlassian.net/browse/ELS-58).

## Source and authorization

Fetched and fast-forward pulled latest origin/main before creating ELS-58-student-directory at `144890c86780ca3e30ab4c5dbec7bcd101470887`. Existing ELS-47 branch/worktree/private configuration were preserved. ELS-54 PR 30 and ELS-56 PR 32 are merged with recorded human approvals; [merged-main CI passed](https://github.com/komayl-dbouk/Equipment-Lending-System/actions/runs/46195679980). The user explicitly approved the source-grounded ELS-58 plan before implementation; Jira moved to In Progress. ELS-63 coordination is recorded in Jira comment 10193.

## Implemented behavior

Replaces the Students placeholder with bounded server browse/search, exact page metadata, 200 ms debounce, cancellation/generation guards, GET-by-ID inspection and an in-memory selected-borrower summary. Register/edit use the shared mutation boundary, preserve raw drafts/errors, prevent duplicate submissions, invalidate related views and handle uncertain outcomes through read verification. The [ELS-59 handoff](../../docs/frontend/els-58-student-directory-handoff.md) documents state/cache/reference contracts. No backend rule, endpoint, schema, dependency, lockfile or shared auth/cache implementation is changed.

## Tested source and environment

Pre-review fetch/rebase confirmed origin/main was still `144890c`; no integration conflict occurred. Implementation commits are `72e396b5c6dccbb6f802f726d77ccbb8b4a03fab`, `37dcb3349046594c500df0e85b28d553a2869f36` and final executable source `1ec7d1e02ca5a24d93692e9d09a20e1e638fc7b1`. Later evidence/readme changes do not alter application/test inputs. Final student browser metadata records `1ec7d1e`; full Java/database and existing real-boundary runs used `37dcb33`, whose backend/shared-boundary inputs are identical. Publication head, PR and exact-head CI observations are recorded on ELS-58; dependency CI is not this branch's CI result.

Windows, portable Node 24.22.3, Java 17.0.5/JBR, Maven Wrapper 3.9.11, Spring Boot 3.5.16, native PostgreSQL 17.5, installed Chrome 158.0.8127.37 and pinned Playwright Firefox 159.0. The default Node 20 was unsupported; the official portable archive matched its published SHA-256. The executable backend JAR used for browser checks has SHA-256 `9a73b8564042db7771bca6d001fb3d27d23854a14e3592b6b3856441097901d5`. Browsers used Vite's loopback proxy to that real Spring process.

## Observed checks

| Command/check | Actual result | Source and ignored diagnostic output |
| --- | --- | --- |
| `npm.cmd ci` | Unchanged lockfile installed; 105 packages audited, zero reported vulnerabilities | Observed installer result, not security certification |
| `npm.cmd test` | 55 passed in 7 files | Final executable bytes; `target/els58-preflight/frontend-test-final.log` |
| `npm.cmd run build` | TypeScript and Vite production build passed | Same bytes; `target/els58-preflight/frontend-build-final.log` |
| `npm.cmd run browser:test -- --reporter=line` | 17 passed in Chrome, including existing shell checks | Same bytes; `target/els58-preflight/frontend-browser-final.log`; no baseline replacement |
| `.\mvnw.cmd --batch-mode --no-transfer-progress verify` | 200 tests, zero failures/errors/skips; BUILD SUCCESS | `37dcb33`; `target/els58-preflight/maven-verify-final.log` |
| `.\mvnw.cmd --batch-mode --no-transfer-progress -Pdatabase-test verify` | 200 unit/controller + 200 PostgreSQL integration tests, zero failures/errors/skips; BUILD SUCCESS | `37dcb33`; `target/els58-browser/7b10fa87050148559b85b26f407d43e7/database-verify.log` |
| Existing real security suite | 10 passed across Chrome/Firefox | Same run directory, `playwright.real.config.ts.log` |
| Real student browser/API/SQL suite | 16 passed: eight scenarios in each browser | Final `1ec7d1e`; `target/els58-browser/51676dbb324f4f3cb07cfa9e87ad8fed/playwright.students.config.ts.log` |
| `python -B tools/release/test_prepare_submission.py` | 10 passed | `target/els58-preflight/release-guards.log` |
| `python -B tools/release/prepare_submission.py --revision 1ec7d1e02ca5a24d93692e9d09a20e1e638fc7b1 --output target/release/els58-source-final` | Export/notice guards accepted 458 exact Git members | Archive SHA-256 `9cc5586e6941f338fe0f67c64275190d99e429f226047853ee55b3f67f118af3`; candidate only, not submission |

## Independent acceptance oracles

| Contract area | Executed oracle and expected result |
| --- | --- |
| WEB03: directory | 27 synthetic SQL rows prove tied-name/ID ordering, literal percent/underscore matching against counterexamples, page size/complete totals, empty/out-of-range pages. UI suppresses one-character/raw-255 queries; real shared-client calls reject invalid query/page/size with unchanged SQL snapshot. Backend PostgreSQL tests retain query-boundedness coverage. |
| WEB05: precision | Real IDs `9007199254740993` and `9223372036854775807` survive list, GET, selection and maximum-ID PUT exactly. Raw response parser checks the three-field Student and numeric ID token. Controlled tests retain above-safe-integer totals as decimal strings. |
| WEB06: register/edit | Exact SQL ID/name/email after normalized create/edit; own-email edit succeeds. Case-variant duplicate POST/PUT, invalid email, missing PUT and raw overlength requests leave snapshots unchanged. Valid maximum 120/254 lengths persist exactly. Draft, summary focus and dependent-cache invalidation are checked. |
| WEB13: races/recovery | Hold actual backend responses, change query/sign out, release the old response: stale data cannot refill views/cache/selection. Double-click a pending action rejected by real backend 401: one request, no rows or replay, private draft removed. Forward a POST that commits, drop its response: one row, blocked second write, explicit GET verification and exact SQL values. A deleted fixture makes detail 404 clear selection and refresh directory. Controlled tests supplement offline, partial-detail and nonmatching-create recovery. |
| WEB14: interaction/layout | Actual synthetic data at 360/768/1440 in both browsers; keyboard opens the form, follows focus, closes with Escape and restores focus. Overflow, action sizes and reduced motion checked. All six final directory captures and Firefox long-selection mobile capture were visually inspected: long fields wrap, controls remain readable and actions reflow. Scoped observations, not complete accessibility/zoom certification. |

Tests: [real browser/API/SQL](../../frontend/browser/students.real.ts), [component](../../frontend/src/features/students/StudentDirectory.test.tsx), [controlled browser](../../frontend/browser/students.spec.ts). SQL/server values are independent expected-state oracles; screenshots/interception alone are not persistence proof.

## Reproduction, cleanup and distribution

Use [frontend instructions](../../frontend/README.md). The native fallback used task-local supported tools; machine-specific paths are omitted:

```powershell
.\tools\validation\run-student-browser.ps1 -NodeExe $NodeExe -JavaHome $JavaHome -BrowserCache $BrowserCache -PostgresBin $PostgresBin -VerifyDatabaseProfile -IncludeBoundaryChecks
# Final source rerun after UI/test adjustments, with unchanged backend inputs:
.\tools\validation\run-student-browser.ps1 -NodeExe $NodeExe -JavaHome $JavaHome -BrowserCache $BrowserCache -PostgresBin $PostgresBin
```

Docker health probes, including the requested retry, timed out; no unrelated engine was restarted/pruned. The fallback created a unique task directory, SCRAM credentials, separate browser/test roles/databases, loopback PostgreSQL 15432, app 18132 and browser servers 14132/14133. Each run stopped its owned Java/PostgreSQL processes. Final `stop.log` reports server stopped; `pgdata` and `admin.password` are absent. Existing `.env`, other projects and original assignment material were preserved. The targeted generated-secret/complete-Authorization log scan reports `privateValuesFound: false`; this is not an exhaustive privacy audit. No credentials, traces or runtime binaries are committed.

Reviewed synthetic captures: [mobile Chrome](els58-layouts/students-real-chromium-360.png), [tablet Chrome](els58-layouts/students-real-chromium-768.png), [desktop Firefox](els58-layouts/students-real-firefox-1440.png), [long selection on mobile Firefox](els58-layouts/students-selected-real-firefox-360.png). These are captures, not replacement baselines. [Sanitized results](els-58-results.json) retain source/environment identities without execution dates.

Backend src/POM and original upstream legal bytes remain unchanged. Current merged frontend inventory policy is exact direct dependency pins plus the unchanged transitive lockfile; ELS-63 coordination covers retaining the feature/browser files in future production packaging/inventory. No guard was disabled or hash hand-edited.

## Failures and corrections

Initial component/browser assertions used ambiguous action names and an old pending label; labels/assertions were corrected without removing disabled/one-write checks. Typecheck rejected a Testing Library option copied from Playwright; it was removed. The first real student run had 12 passes and four failures: the same error locator matched field and summary, and a synthetic email exceeded 254 by one character in each browser. The assertion now uses the field's accessible description and the fixture uses the valid 254 boundary. Quiet psql output preserves scalar RETURNING IDs. The corrected full run passed all 26 real checks. Screenshot review prompted long-selection wrapping and inline tablet/desktop actions; final student checks passed all 16 again. A focused regression also ensures uncertain registration never promises to overwrite a different existing record. No failed run or automatic-approval quota rejection is reported as an execution success.

## Limits

The branch was pushed, but the GitHub integration rejected PR creation with 403 `Resource not accessible by integration`. GitHub reported zero workflow runs for pushed head `3acffca`; this is not a passing CI result. The [manual PR handoff](../../docs/reviews/els-58-student-directory-pr.md) supplies the exact first-person title/description, base/head and reviewer. PR creation, reviewer request and exact-head CI remain pending; ELS-58 stays In Progress until publication makes it reviewable. The final pushed head and publication observations are recorded on Jira.

The current GitHub workflow runs Java/PostgreSQL, delivery helpers, source guards, Docker packaging and backend release acceptance. Frontend type/component/browser checks are local proof; this workflow does not run them. Exact-head CI cannot be inferred from dependency CI or local logs. ELS-57/59/63 implementations remain separate; ELS-59 was not started. Production same-origin packaging and instructor-facing ELS-66 actions remain their owning cards. No human approval, merge, effort, meeting or unexecuted test is claimed.


## Current-main review corrections

This section supersedes the original pre-dashboard handoff. The review integrated main at `8b0aee4` without dropping the Students documentation or ELS-60 overview. It resolved the README conflict, supplied complete independent loan/overdue fixtures for intercepted browser tests and retained every real security/dashboard scenario. Shared runner options now accept both TestConfig and Grep; common configurations exclude credentialed package tests from the intercepted suite and preserve all applicable real feature suites. A shared SQL transport lets the merged overview cases also use the documented native PostgreSQL fallback. Mobile controls have scroll margins above the fixed navigation.

Observed on the corrected source: type checking, production build and 70 unit/component tests passed; all 17 intercepted browser checks passed. The real isolated PostgreSQL runner passed 16 student cases across Chrome/Firefox; the retained security/dashboard runner passed another 14. Both Maven profiles passed: 200 unit/controller tests and 200 PostgreSQL integration tests, with no failures/errors/skips. The unchanged release guards and helper guards passed 10 and 15 cases respectively in the parallel release review. Source code review found no remaining student feature blocker. Synthetic-data mobile, desktop and long selected-borrower screenshots were visually inspected again.

Commands used: supported Node 24 running tsc, vitest, Vite and Playwright directly; `run-student-browser.ps1` and `run-browser-boundary.ps1` with JDK 17 and the installed browser cache; `mvnw.cmd -o --batch-mode --no-transfer-progress verify` and `-Pdatabase-test verify`. The reviewer-owned test database uses PostgreSQL 17.5 and a name ending in `_test`. An initial orchestration attempt used a different suffix and was correctly rejected by the database safety guard; the names were corrected, without weakening the guard. A first log redirection also lacked its ignored target directory; creating it corrected the runner invocation.

Actual final commit/CI are recorded in the PR handoff. Historical publication-blocker notes above are superseded by the authorized push and PR update. No human approval, merge, effort or meeting is inferred from automated results. The native fallback was inspected but this review executed the Docker path. Subject/ and existing private environment files were untouched.
