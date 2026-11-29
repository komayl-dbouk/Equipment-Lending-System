# Separate-container delivery evidence

Owner: Hussein Chreif. Reviewer: Hussein Chalhoub. Card: ELS-68. Branch: ELS-68-separate-containers. Base: merged ELS-67 at aaf4d9e. The owner requested separate frontend/backend containers and Dockerfiles. This is a packaging change; Java source, dependencies, database schema and business rules are unchanged.

## Result and boundaries

The root Dockerfile builds only the Spring backend; frontend/Dockerfile builds the locked React source and runs it under non-root Nginx. Compose has frontend, app and postgres. Only frontend publishes a loopback port; API/health requests go to internal app:8080. Nginx preserves Authorization, Cookie, Origin and Fetch Metadata, does not intercept API errors, and disables upstream retries. Explicit shell routes and immutable fingerprinted assets retain their cache policies; missing assets remain non-HTML 404s. No credentials enter the frontend image/environment. Docker DNS resolves replacement backend addresses without recreating frontend.

Existing app/postgres service and database-volume names are preserved. No user database, private environment file or Subject input was modified/reset. Disposable acceptance creates its own resources and performs only its explicitly owned reset/reseed. The helper checks frontend ownership/binding and exact normalized proxy configuration, backend/database internal bindings, actual backend credentials and database identity before authenticating. Windows CRLF and image LF are normalized for this byte-content comparison; changed proxy content is rejected.

## Executed verification

| Check | Observed result |
| --- | --- |
| Independent Docker builds | Backend and frontend images built successfully. Nginx syntax/runtime directory check passed under non-root nginx. |
| Backend image inspection | Actual /app/app.jar copied from an owned inspection container; no BOOT-INF/classes/static frontend assets. Inspection container removed. |
| Frontend image inspection | Own index.html present, no /app/app.jar, non-root UID. |
| Frontend strict TypeScript and Vitest | Passed; 84 tests in 12 files. |
| Default Maven verify | Passed; 200 unit/controller tests, zero failures/errors/skips. |
| PostgreSQL Maven profile | Passed; 200 unit/controller plus 201 PostgreSQL integration tests, zero failures/errors/skips. Used a new tmpfs database els68_test on loopback 15468, private process credentials and owned cleanup. |
| Demo helper regressions | 17 passed, including changed proxy and published backend rejection before HTTP requests. |
| Source-release guards | 10 passed. |
| Real packaged browsers | 18 passed across Chrome and Firefox through the three separate containers. Existing lifecycle/SQL/race/recovery/exact-ID/keyboard/layout/24 axe scans retained; new foreign-Origin and Cookie probes returned JSON 403 without changing inventory. |
| Real Compose delivery | Passed: three services, proxied health, missing/wrong access/no writes, guarded seed/read-only rerun, private checkpoint/log checks, non-root frontend/backend, original frontend retained across forced backend recreation, same database identity/counts, drift rejection and owned reset/reseed. |
| Initial JavaScript | 106,291 gzip bytes through Nginx, below the unchanged 250 KiB budget. No new Lighthouse performance claim. |
| Report | Current deployment text/model and canonical PDF regenerated; rendered pages inspected. Historical combined-image evidence remains historical. |

Executed commands include `docker build -t els68-backend .`, `docker build -t els68-frontend frontend`, `docker run --rm els68-frontend -t`, both `mvnw.cmd -o --batch-mode --no-transfer-progress [ -Pdatabase-test ] verify` profiles, `python tools/demo/test_demo_helpers.py`, `python -B tools/release/test_prepare_submission.py`, strict tsc and vitest, and:

```powershell
.\tools\validation\run-packaged-browser-smoke.ps1 -NodeExe $reviewNode -Image els68-backend -FrontendImage els68-frontend -Port 18168 -BrowserChannel chrome -EvidencePath target/els68-browser-results.json
.\tools\demo\verify-package.ps1 -ProjectName els-demo-els68-final -Port 18068 -EvidencePath target/els68-package-final-results.json
```

Supported Node 24.22.3, Java 17, Maven Wrapper 3.9.11, PostgreSQL 17.5 and the existing browser cache were used. Frontend runtime is the verified Nginx 1.30.8 Alpine image. Production dependency lockfiles are unchanged. Backend notice build-input identity is unchanged because src/POM are unchanged; source-only distribution still does not claim image/runtime redistribution clearance. Nginx reference: https://nginx.org/en/docs/http/ngx_http_proxy_module.html .

## Failures and corrections

The first frontend startup failed because default FastCGI/uWSGI/SCGI temporary directories required privileged filesystem writes even though those protocols are unused. All Nginx temporary directories now use /tmp; no root runtime was substituted. The first helper rerun exposed CRLF/LF differences in the fake proxy output; both compared values are normalized while substantive proxy differences remain rejected. The first Windows Maven attempt stalled at JVM attach with a denied named pipe in the sandbox; its verified task processes were stopped, then the full verification passed with working attach permissions. These attempts are not represented as passing runs.

Local image/Compose checks ran against the modified working tree based on aaf4d9e. Sanitized result JSON and selected LF-normalized input hashes identify that local scope; they do not relabel the base commit as containing the change. Exact committed-source export and final-head CI are recorded separately in the PR/Jira handoff. Reviewer approval, merge, new human rehearsal/effort and Moodle submission are not inferred. No self-approval/self-merge or external submission is performed.
