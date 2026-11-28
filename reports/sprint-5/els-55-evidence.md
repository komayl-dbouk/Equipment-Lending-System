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
