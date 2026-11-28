# ELS-55 frontend foundation evidence

## Scope delivered

Created the isolated `frontend/` static React/TypeScript Vite application on branch `ELS-55-frontend-foundation`, based on accepted ELS-53 merge commit `c3fb8cd`. The client supplies the responsive staff shell, declarative browser routes, route lazy loading/error containment, shared accessible components, explicit pending route placeholders, and committed visual-regression baselines. It contains no API client, authentication, credential storage, feature records, operational counts, or feature mutations.

## Dependency decision

Registry metadata was checked before installation. The direct pins are React/React DOM 19.3.1, React Router 8.5.3, Vite 8.4.0, plugin-react 6.3.0, TypeScript 7.0.2, Vitest 5.1.2, Testing Library packages, jsdom 31.0.1, and Playwright 1.65.1. `package-lock.json` captures the complete resolved graph. The frontend README records direct package licenses and explains that the existing backend notice inventory does not cover this client.

## Actual frontend verification

| Command | Result |
| --- | --- |
| `npm.cmd run build` | Passed: TypeScript build and Vite production bundle completed. |
| `npm.cmd run test` | Passed: 2/2 component tests. The field test checks error association; the dialog test checks focus restoration. |
| `node_modules\\.bin\\playwright.cmd test --reporter=line --update-snapshots` | Passed: 4/4 real Google Chrome checks. It verified Overview at 360px, 768px, and 1440px with no horizontal overflow, created the three baselines, and verified Escape close/focus return. |
| `node_modules\\.bin\\playwright.cmd test --reporter=line` | Passed: 4/4 Chrome checks against the committed baselines. |

The inspected baselines are `frontend/browser/shell.spec.ts-snapshots/overview-360-win32.png`, `overview-768-win32.png`, and `overview-1440-win32.png`. They show bottom navigation on mobile/tablet and the desktop sidebar at 1440px.

## Correction record

The first browser-run attempt did not provide a usable result: a stale Vite server on port 5173 did not respond, and Playwright was navigating a relative URL without a base URL. The test setup was corrected to start Vite on dedicated port 4173, use the installed Chrome executable explicitly, and set Playwright's base URL. The direct rerun passed. No claim about CI is made here; CI status must be read from the pull request head after it exists.

## Pending project-wide checks

| Command | Result |
| --- | --- |
| `mvnw.cmd verify` | Passed: 200 unit/controller tests, zero failures, errors, or skips. |
| `mvnw.cmd -Pdatabase-test verify` | Passed against the isolated PostgreSQL 17.5 container: the same 200 unit/controller tests plus 193 integration tests, zero failures, errors, or skips. |

The first database-profile attempt was not counted as a verification result because Docker Desktop's engine was not running and PostgreSQL could not be reached. Docker Desktop was then started, the isolated `els-tests` database became healthy, and the profile was rerun successfully. The isolated test compose resources are removed after verification.

## PR review corrections and final local verification

The project lead authorized correcting the review findings. Original reviewed PR head: `c70cc2d466aa81d3228349d11ebb950437d8de6f`. The branch was rebased onto merged ELS-54/main `9c0643faf384643875237c46c064474e17ebf170`, producing foundation commit `a4951b8`; the correction commit follows it. No backend source, schema, security configuration or dependency version was changed by these corrections.

Independent browser probes reproduced five defects: the error boundary persisted across navigation after a failed lazy import; multiple mounted dialogs used the first instance's accessible title; pending icon actions could still execute; the summary anchor had no input target; and the test configuration depended on a fixed Windows Chrome path. Corrections add route-specific boundary keys and explicit reload retry, instance-specific dialog IDs, disabled/busy pending icon actions, explicit field IDs with combined help/error descriptions, and portable Chromium/channel selection. Test isolation now explicitly cleans mounted component trees. The locked jsdom engine minimum is reflected in package metadata and documentation without changing package identities. Mobile navigation labels now meet the accepted 14px minimum, and the swapped Equipment/Students card references are corrected.

Final local environment: Windows, Node 24.22.3, npm 11.18.0, Playwright 1.65.1, installed Chrome 158.0.8127.37; Java 17 and cached PostgreSQL 17.5. A fresh task-owned `els-pr31-review-db` served only `els_pr31_review_test` on loopback port 15431 with disposable credentials kept out of logs. It was stopped and removed after verification. The browser suite owns and stops its loopback Vite server on port 4173.

| Final command/check | Observed result |
| --- | --- |
| `npm ci --offline --no-audit --no-fund`, invoked with supported Node and npm's CLI | Clean locked install passed, 103 packages; no new browser download. |
| `node node_modules/typescript/bin/tsc -b` then `node node_modules/vite/bin/vite.js build` | Passed. Initial JS entry 101.23 kB gzip plus lazy route chunks; within the proposed 250 KiB initial-JS budget. This is bundle size, not Lighthouse or user latency. |
| `node node_modules/vitest/vitest.mjs run` | Five tests passed across three files, including pending-action prevention, independent dialog names and explicit input IDs/descriptions. |
| `ELS_BROWSER_CHANNEL=chrome node node_modules/@playwright/test/cli.js test --reporter=line` | Eight tests passed against inspected baselines: three responsive/visual sizes, Escape/focus return, summary-to-input focus and keyboard containment, navigation after a failed route, retry after a transient failed import, and direct/unknown routes. |
| Visual inspection | All three committed Windows screenshots inspected; mobile/tablet baselines intentionally refreshed for 14px navigation labels, then the suite rerun without snapshot updates. |
| `mvnw.cmd -o --batch-mode --no-transfer-progress verify` | 200 unit/controller tests passed; zero failures/errors/skips. |
| `mvnw.cmd -o --batch-mode --no-transfer-progress -Pdatabase-test verify` | 200 unit/controller and 196 PostgreSQL integration tests passed; includes merged ELS-54. Zero failures/errors/skips. |
| `python -B tools/release/test_prepare_submission.py` | Ten release guard regressions passed. Exact correction-revision export is checked after committing and in CI. |

The intentionally aborted Students module requests emit expected React/Vite error diagnostics in the two recovery tests; successful heading assertions prove recovery. Initial local setup attempts included an incomplete offline cache and a build started before dependency installation had finished, which produced a transient native-binding error. Installation was allowed to complete, the supported Node runtime was used explicitly, then a clean offline install and the full frontend suite passed. Those failed attempts are not counted as passing builds.

The existing GitHub workflow covers backend/package/release checks, not this new frontend suite. The new local results above must not be inferred from a green backend badge. The final pushed SHA and exact-head CI/export result are recorded in PR #31 and Jira after completion. Other-OS visual baselines, Firefox, real browser authentication, operational workflows, manual screen-reader certification and packaged Spring deep links remain later-card acceptance; no human PR approval or merge is claimed.
