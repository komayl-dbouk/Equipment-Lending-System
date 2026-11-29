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
