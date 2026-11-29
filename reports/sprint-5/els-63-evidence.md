# ELS-63 same-origin package and CI evidence

Owner: Hussein Chalhoub. Required human reviewer: younes285. This record covers local execution only; it does not claim a GitHub Actions result, human approval, or merge.

## Delivered boundary

- The Docker image builds the locked frontend distribution with Node and packages it into the Spring Boot application JAR with Maven. The runtime image contains only the JRE application image and runs as the existing non-root `spring` user.
- `StaffShellController` forwards only the approved SPA shell routes: `/`, `/overview`, `/signin`, `/equipment`, `/students`, and `/loans`. There is no catch-all route.
- Security permits only GET/HEAD for those routes, `/index.html`, `/assets/**`, and `/favicon.ico`; `/api/**` remains staff-protected and all other paths are denied. `/index.html` is explicit because Spring forwards allowlisted routes internally to that file.
- CI performs locked frontend install/test/build, builds the delivery image, installs Chromium, and runs a disposable PostgreSQL/package-browser smoke. The smoke uses no Vite server, proxy, or intercepted response.

## Actual local verification

| Check | Observed result |
| --- | --- |
| `npm.cmd run test` in `frontend` | 44 tests passed. |
| `npm.cmd run build` in `frontend` | Passed; Vite produced the production distribution. |
| `mvnw.cmd --batch-mode --no-transfer-progress verify` | 200 tests, zero failures/errors/skips. |
| `mvnw.cmd --batch-mode --no-transfer-progress -Pdatabase-test verify` | 200 unit/controller and 201 PostgreSQL integration tests, zero failure/error report entries after setting the documented process-local test database variables. |
| `docker build --progress=plain -t els63-package-test .` | Passed. Image ID `sha256:5d8409d3c08dbc594df72077358d35a2c594db303bc64a68a5f2c66e0c2d1e33`. The Maven container stage took 8:04 while resolving its initial dependency cache. |
| `tools/validation/run-packaged-browser-smoke.ps1` | Two Chromium checks passed against the packaged image and a disposable PostgreSQL container: allowlisted shell/assets, denial of unknown/API paths, and real same-origin staff sign-in/protected JSON request. Task-owned containers and network were removed. |
| `python -B tools/demo/test_demo_helpers.py` | 15 tests passed. |
| `python -B tools/release/test_prepare_submission.py` | 10 tests passed. |
| `git diff --check` | Passed. |

## Observed correction

The first packaged-browser run exposed a real 401 on public routes: an allowed route forwarded to `/index.html`, whose internal dispatch was not yet allowlisted. Adding `/index.html` to the explicit GET/HEAD allowlist restored the static shell without adding a global fallback. A second assertion expected 403 for an unknown route; the configured stateless Basic entry point correctly produces a 401 challenge instead. The test now asserts that exact denial outcome. No access rule was weakened.

The first exact-head GitHub Actions run then passed frontend, Java, PostgreSQL, helper, release-guard, image-build, and browser-install steps, but its packaged-browser runner called Windows-only `curl.exe` on Ubuntu. The runner now selects `curl.exe` only on Windows and `curl` on non-Windows hosts. Its Windows package smoke was rerun successfully before the correction was pushed; the subsequent CI result must be inspected independently.

## Limits and review gate

The local browser smoke proves the selected packaged, loopback, same-origin boundary only. It does not prove GitHub CI, remote TLS, all browser engines, human review, approval, or merge. Before CODE REVIEW, this branch still requires a commit, push, PR state/check inspection, and reviewer request to younes285.


## Current-main review corrections

The review integrated main at `8b0aee4` and retained the implemented dashboard. The packaged smoke now expects its actual heading and checks same-origin create/read/delete, JSON missing-endpoint responses, missing-asset 404s, shell no-store and fingerprinted-asset immutable caching, plus the <=250 KiB initial JavaScript gzip budget. The existing private API protections and exact shell allowlist remain intact. No global HTML fallback was introduced.

The Docker context was tightened to production frontend source/build metadata, Java main source and Maven inputs. Actual scratch-context inspection found 90 allowed files and no browser/unit fixtures, Java tests, node_modules, environment files, Subject, logs or generated target content. The image build intentionally skips test compilation after checkout/CI verification. Frontend CI now also checks unused locals/parameters and switch fallthrough using the existing TypeScript compiler; no dependency was added. Common browser configuration/runner options preserve the independent feature suites when the team branches merge.

Compose's trusted origin previously defaulted to the Vite URL, which would reject packaged browser writes. Its absent-value default now follows the loopback application port; the example uses the normal packaged port. Resolved configuration checked both the example value and an absent-value application-port override without printing private values. Existing environment files are not overwritten. The new same-origin release runbook distinguishes production and explicit Vite development origins and supplies the clean-checkout Docker/PowerShell path.

Observed so far on the corrected source: TypeScript and unused-code/fallthrough checks passed; 59 unit/component tests, production build and 11 intercepted browser regressions passed. Initial frontend entry is 106.13 kB gzip, matching the merged dashboard baseline; this is a build measurement, not latency. Both Maven profiles passed: 200 unit/controller and 201 PostgreSQL integration tests, no failures/errors/skips. Helper/release guards passed 15/10. The actual multistage Docker build passed; image `sha256:7f94b8d7ad0149ea1d1e9d5b3862882d508ef9c2332339523de787d90a0e184d`. First-time image-layer/dependency downloads were slow; the interrupted download was resumed from cache. The reviewer's initial Java test databases were rejected for not ending in `_test`; corrected names passed without changing the safety guard.

Packaged browser results, refreshed notices/source candidate and actual final-head CI are recorded in the subsequent handoff. Historical pending-publication text above does not override the actual PR state. No human approval or merge is inferred. Subject and private user environment files were untouched.


### Final packaged results

All three real packaged Chrome checks passed without Vite/interception: shell/deep links and cache policy; protected sign-in; persisted same-origin equipment create/list/delete, JSON API 404, missing asset 404 and bundle limit. The served entry gzip measured 104,966 bytes against the 250 KiB budget. The first added CRUD assertion incorrectly assumed a GET-by-equipment-ID endpoint; the contract provides a complete list, so the test now reads that list and proves presence/removal there. The unsupported request returned 405 as expected; no backend endpoint was added to satisfy a test.

The actual Compose demonstration verifier passed too, using an unused owned project/port: public health, missing/invalid access with unchanged SQL, authenticated persistence, read-only seed rerun, checkpoint/log privacy, non-root runtime, loopback/internal database, drift rejection and reset/reseed counts. Its final image was `sha256:50d3a183213c8fc3bb9c2d388fc14eec996733c93bdf2c5e5947fbfe57d564ea`; cleanup reported the owned project, volumes, private configuration and checkpoint removed. Image hashes can differ between independent builds; these records identify the artifacts actually exercised.

The notices inventory was regenerated from the built Java JAR and the exact source-input revision. The first audit attempts found the embedded Spring Boot tools and committed Maven Wrapper absent from the local resolved cache. Official Maven Central artifacts were fetched as supplemental audit inputs and their SHA-256 matched the embedded/committed bytes; official parent POM chains resolved license declarations. All 72 inventoried artifacts and preserved legal-material bytes were checked; existing legal files were unchanged. Source export validates the final commit separately, and its result/CI are recorded on the PR.

The review does not claim frontend behavior from mocked responses, a production latency score, complete ELS-64 acceptance, human PR approval or merge. It preserves the original release/runtime licensing boundary stated in the inventory.
