# Separate frontend and backend containers

ELS-68 implements the lead's deployment preference. The layered Spring application and existing API/security rules remain intact. Deployment now has three independently built/run services:

| Service | Build/runtime | Responsibility |
| --- | --- | --- |
| frontend | frontend/Dockerfile: Node build, Nginx runtime | Serve compiled React assets and proxy API/health requests |
| app | root Dockerfile: Maven/Java build, Java 17 runtime | Spring Boot controllers, services, transactions and persistence |
| postgres | PostgreSQL 17.5 | Persistent data, constraints and Flyway schema |

```mermaid
flowchart LR
  Browser -->|loopback HTTP| Frontend[frontend:8080 Nginx + React assets]
  Frontend -->|API and health requests| Backend[app:8080 Spring Boot]
  Backend -->|JDBC| Database[(postgres:5432)]
```

Only frontend publishes a host port. The browser still uses relative `/api/` requests on the frontend origin. Nginx preserves Authorization, Origin, Cookie and Fetch Metadata headers; Spring validates them. It does not intercept backend error bodies or retry upstream requests. Thus no CORS opening, embedded staff secret or automatic write replay is introduced. Docker DNS resolves app dynamically so replacing the backend container does not pin an obsolete address. Frontend has no staff/database secret environment. Both application containers run as non-root users.

## Launch

Start Docker Desktop. Create `.env` from `.env.example` only if absent; set private distinct database passwords and nonblank staff username/password. Keep an existing database's original password. Do not copy private files between checkouts or reset volumes to change packaging.

```powershell
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
# Set your private configuration before continuing.
$env:ELS_APP_PORT = '18080'
$env:ELS_TRUSTED_APP_ORIGIN = 'http://127.0.0.1:18080'
$demoProject = 'els-demo-try'
docker compose -p $demoProject --env-file .env up --build -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Startup failed.' }
Invoke-RestMethod http://127.0.0.1:18080/actuator/health
Start-Process http://127.0.0.1:18080/signin
```

Use the exact configured origin in the browser. Compose builds each Dockerfile separately, starts PostgreSQL, starts the backend, and waits for frontend health through the real proxied backend health endpoint. Flyway migrates and Hibernate validates. The backend JAR contains no compiled frontend assets. Node/Maven are build tools and do not run in the final service images.

For an empty owned demo only, `tools/demo/seed-demo.ps1 -ProjectName $demoProject -EnvFile .env -BaseUrl http://127.0.0.1:18080` creates synthetic records. The helper verifies frontend ownership/binding/proxy configuration, internal backend/database bindings and actual database/credential identity before sending authenticated requests. A changed or incomplete seed stops rather than replaying writes.

```powershell
docker compose -p $demoProject --env-file .env ps
docker compose -p $demoProject --env-file .env logs -f frontend app
docker compose -p $demoProject --env-file .env down
```

Ordinary down preserves the existing named database volume. Upgrading the same Compose project retains that volume; any old published backend port disappears when Compose recreates app. Keep service name app for existing tooling and the database volume name for existing data. Reset only through the explicitly confirmed disposable-project helper.

## Development and verification

For Vite development, run the split Compose deployment, then set backend ELS_TRUSTED_APP_ORIGIN to `http://127.0.0.1:5173`. The Vite `/api` proxy can target the loopback frontend port using ELS_API_TARGET; Nginx forwards the original browser metadata unchanged. Production uses only the configured frontend origin.

Build individual images with `docker build -t els-backend .` and `docker build -t els-frontend frontend`. The packaged runner accepts `-Image els-backend -FrontendImage els-frontend`; it creates its own three containers/network and removes only those resources. CI builds both images and runs the existing full acceptance suite through Nginx, plus foreign-origin/cookie rejection checks. See the ELS-68 evidence for actual results. The existing third-party source inventory remains a backend reference inventory; it does not grant binary/image redistribution approval for Nginx/OS/Node/Java/PostgreSQL.
