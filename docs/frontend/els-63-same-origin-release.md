# Same-origin staff release

Original ELS-63 owner: Hussein Chalhoub. Human reviewer: Mostafa Younes. That increment packaged the SPA into the Spring JAR. ELS-68 supersedes that packaging with separate frontend/backend Dockerfiles and containers; use the [current deployment guide](../deployment/separate-containers.md). The single browser origin and API protections below are preserved. No Vite process is needed in production.

## Clean checkout

Use Docker and PowerShell. Create `.env` from `.env.example` only if absent. Set private distinct database passwords and nonblank staff credentials there; never print or commit it. For the normal application port, set `ELS_TRUSTED_APP_ORIGIN=http://127.0.0.1:8080`. If changing ELS_APP_PORT, change that origin to the exact browser URL too. An absent origin in Compose defaults to the loopback application port. Existing environment files containing the old Vite origin must be updated deliberately.

```powershell
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
# Set the private values and exact trusted browser origin before continuing.
$demoProject = 'els-demo-local'
docker compose -p $demoProject --env-file .env up --build -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Demo startup failed.' }
.\tools\demo\wait-for-health.ps1 -BaseUrl http://127.0.0.1:8080
.\tools\demo\seed-demo.ps1 -ProjectName $demoProject -EnvFile .env
```

Open `http://127.0.0.1:8080/signin` and enter the configured staff credentials. The database has no published host port. Follow the existing demonstration runbook for other ports and reset ownership. Stop only your project with `docker compose -p $demoProject --env-file .env down`; do not reset existing volumes as part of a normal build/run. For Vite development, explicitly set the backend trusted origin to its exact loopback Vite URL instead; this is separate from packaged deployment.

## Routing and caching

GET/HEAD for the explicit shell routes forward to index.html. API failures never fall through to HTML; protected requests remain staff-only. Unknown routes are denied. A missing asset stays a 404. Index/shell responses use no-store; content-hashed `/assets/` resources use public immutable one-year caching. No private API response inherits that static asset policy.

The separate inspected Docker contexts contain only frontend production source/build metadata or Java main source/Maven build inputs, respectively. It excludes frontend unit/browser fixtures, node_modules, generated output, environment files, logs, Subject and Java test sources. Tests still run from the checkout in CI before the delivery image is built.

## Verification and size

CI runs TypeScript strict checks plus unused-code/fallthrough checks, component tests, production build, PostgreSQL verification, release/helper guards, Docker packaging and the packaged same-origin browser suite. The existing backend release acceptance remains enabled. Run both documented Maven profiles locally when reviewing backend/security changes.

The packaged browser suite verifies explicit shell/deep links, real sign-in, same-origin create/read/delete, JSON 404s, no HTML fallback for missing resources, cache headers and the <=250 KiB initial JavaScript gzip budget. It has no Vite proxy or intercepted responses. Its credentials and database are disposable; traces/videos are off and owned containers/network are removed. Measurements are build/network byte counts, not production latency or a Lighthouse score. See the ELS-63 evidence and PR for actual commands, source revision, results and CI.
