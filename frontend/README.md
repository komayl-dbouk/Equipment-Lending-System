# Equipment Lending staff shell

ELS-55 provided the staff shell; ELS-56 adds a tab-local staff sign-in and the shared API boundary. Credentials are encoded only for explicit `fetch` Authorization headers and remain in a module closure: they are never persisted in browser storage, URLs, props, logs, or build settings. Sign-out cancels owned requests, clears that closure, and returns to `/signin`; it does not revoke the server credential or guarantee browser-memory/cache erasure.

## Run and verify

Use Node 22.22.2+, 24.15+ or 26+ within the supported engine ranges in `package.json`; these match the locked jsdom dependency. The corrections were verified with Node 24.22.3. Use `npm.cmd` on PowerShell:

```powershell
cd frontend
npm.cmd ci
npm.cmd run test
npm.cmd run build
npm.cmd run browser:test
```

`browser:test` defaults to Playwright's Chromium. Install that browser with `npx.cmd playwright install chromium` if it is absent (Linux hosts may also need Playwright's documented system dependencies). To use an already installed supported channel instead, set `$env:ELS_BROWSER_CHANNEL = 'chrome'` or `'msedge'` before the command. The test server uses the same Node executable as Playwright; no workstation-specific executable path is committed. The passing local correction run used installed Chrome, without a browser download.

Screenshots are visual regression fixtures, not production assets. Playwright keeps platform-specific baselines because system fonts/rendering differ. The committed baselines were visually inspected on Windows/Chrome; a different OS must generate and review its own baselines before claiming visual acceptance there. Do not silently update baselines to hide an unexpected regression. Local dev-server deep links are not proof of packaged Spring routing, which belongs to ELS-63.

## Component handoff

- `src/app/AppShell.tsx` owns the desktop sidebar and mobile/tablet bottom navigation.
- `src/shared/api` owns credential construction, request cancellation, lossless numeric-token parsing, branded IDs, date-only utilities, and safe request errors. Future feature cards must consume this boundary rather than call `fetch` directly.
- `src/shared/ui` owns reusable button, icon action, field/error, card/data wrapper, badge/live notice, state, and native-dialog components.
- Students supplies the bounded directory, register/edit forms and memory-only borrower selection. Other feature placeholders remain owned by their cards; see the [ELS-59 selection/cache handoff](../docs/frontend/els-58-student-directory-handoff.md).
- IDs returned by APIs remain canonical decimal strings and calendar-date strings remain date-only values; they must not be coerced through JavaScript numbers or instants.
- `Field` accepts a stable caller ID for error-summary links and merges help/error descriptions. Each `Dialog` has a unique title ID, including when another closed dialog remains mounted. Both button forms disable pending actions. Route boundaries reset on navigation; explicit error retry reloads the current route to clear a rejected lazy-import cache. Future feature owners must account for unsaved drafts before reusing this full-page recovery behavior.

## Direct dependency inventory

The lockfile is the complete transitive inventory. Direct packages are pinned exactly in `package.json`, including lossless-json 4.3.4 (MIT) for numeric-token parsing. This client inventory is separate from the existing backend notice inventory.

## Real backend development and shared client contract

Run the split Compose setup with private local credentials. For a host Vite server, set ELS_API_TARGET to the published frontend loopback URL (for example http://127.0.0.1:18080); the backend remains internal. Set `ELS_TRUSTED_APP_ORIGIN=http://127.0.0.1:5173` in its environment; Compose now forwards this setting. From `frontend`, `npm.cmd run dev` serves only loopback at port 5173 with strict port selection. `/api` is reverse-proxied to `http://127.0.0.1:8080` without rewriting Origin/Fetch Metadata. Set `ELS_API_TARGET` to the published frontend loopback URL when it differs from the default proxy target. Do not point it at an unreviewed remote host or put credentials in Vite variables. CORS stays closed. Production uses a dedicated Nginx frontend container proxying to the internal Spring backend; see [the same-origin release runbook](../docs/frontend/els-63-same-origin-release.md). The Vite trusted origin above applies only to development.

`auth.begin` creates an unverified tab-local attempt; only a successful protected read permits `auth.confirm`. Sign-in reuses that inventory response as `equipment:list`. Sign-out is available at every supported width, aborts requests and removes private state. A 401 clears access before reading or parsing its body, including broken/HTML responses. No server account, session-expiry timer or login endpoint is invented.

`apiGet(path, validator, {signal, queryKey, cacheKey})` accepts only local `/api/` paths. Use a stable queryKey per mounted search to supersede old results, a cacheKey including query/filter/page context, and a caller AbortSignal for unmount/cancel. Route cleanup cancels reads. Reads have a 10-second timeout and retry one transient network failure only; invalid bodies, size violations, HTTP errors and cancellation do not retry. Response streams are canceled before accumulating more than 1 MiB. Cache entries expire after 30 seconds; invalidate/clear increments a revision so an old read cannot fill the cache after a write or sign-out. The revision guard is conservative: even an unrelated write can require an in-flight reader to refresh.

`apiMutate(method, path, payload, validator, {invalidate, mutationKey, signal})` supports POST/PUT/DELETE without replay. Matching in-flight mutation keys are blocked; use a specific key when independent entities can be edited concurrently. There is no cross-tab/server idempotency promise. Successful or uncertain writes invalidate their domain's related views plus caller-provided prefixes. Network loss, write timeout or an unreadable success response requires authoritative read verification before another attempt. The timeout is 15 seconds. Client failures use safe status/code/message/fieldErrors; recognized business codes are retained, arbitrary server messages/private values are not displayed.

Use `contracts.ts` validators for Student, bounded StudentPage/StudentLookup, Equipment, Loan and empty deletion responses. IDs must originate from integer tokens through the lossless parser; quoted or rounded IDs are rejected. Represent IDs as branded canonical decimal strings and serialize with `idToken` inside `apiMutate`/`serializeMutation`, which use the library's numeric-token serializer. Never use JSON.stringify(BigInt). Pagination page/size are bounded safe integers; potentially large totals remain decimal strings. Calendar dates remain unchanged strings, including valid years below 100. Beirut day calculation is separate from transport.

Example: pass `{studentId: idToken(studentId), equipmentId: idToken(equipmentId), borrowingDate, dueDate}` to `apiMutate('POST', '/api/loans', payload, loan, {invalidate: ['equipment:', 'loans:', 'overdue:', 'overview:']})`. A feature owns draft display/recovery, while this shared boundary owns wire precision, access, cancellation, errors and cache invalidation. No feature should create another fetch/auth implementation.

## Reproduce real browser/API/SQL checks

After the documented Java build, install Playwright Firefox if absent (`npx.cmd playwright install firefox`) and use installed Chrome for the other project. The real suite is separate from the intercepted component/visual suite. From the repository root:

```powershell
.\tools\validation\run-browser-boundary.ps1 -NodeExe 'C:\path\to\supported-node.exe' -JavaHome 'C:\path\to\jdk-17'
```

An optional `-BrowserCache` selects an existing Playwright cache. The helper generates disposable credentials only in child-process environments, owns a fresh cached PostgreSQL 17.5 container, starts the built app and runs both real browser projects. It uses fixed loopback ports 15432/18132/14132/14133 and fails on conflicts; it never takes over another service. It stops only its own app/container and restores its environment. The database contains synthetic records only; SQL fixture cleanup is narrowly owned. Browser trace/video recording is disabled for these credentialed tests.

The real suite covers credentials, mobile sign-out/Back/reload, actual request metadata, large-ID borrowing/returns with SQL oracles, native CLI compatibility, same-site/cross-site/null-origin forms with no writes, and an ambient HTTP-auth challenge followed by credential omission. Its lost-response scenario deliberately relays a real committed request with explicit trusted headers, then drops the response; other tests observe browser-generated headers directly. These checks do not certify remote TLS, XSS immunity, every browser version, production SPA packaging or unfinished feature screens.

## Students integration checks

The regular component/browser commands include Students. Its separate real browser/API/SQL suite runs eight scenarios in both Chrome and Firefox. After building the backend and installing the browsers, use this repository-root command for the isolated Docker setup:

```powershell
.\tools\validation\run-student-browser.ps1 -NodeExe 'C:\path\to\supported-node.exe' -JavaHome 'C:\path\to\jdk-17'
```

If Docker is unavailable, add `-PostgresBin 'C:\path\to\postgresql-17.5\bin'` to create a disposable native PostgreSQL cluster under `target/els58-browser`. This fallback requires PostgreSQL 17.5 binaries and owns only its generated processes, credentials and data. It uses the same fixed ports and separate browser/test databases; occupied ports cause failure. Add `-VerifyDatabaseProfile` to run `mvnw.cmd -Pdatabase-test verify` against its test database, and `-IncludeBoundaryChecks` to run the existing real security suite too. Those two switches apply to the native fallback; without `PostgresBin`, the helper delegates to the existing Docker browser runner, and Maven database verification remains the separate documented command. `-BrowserCache` optionally selects an installed Playwright cache. No existing `.env` is read or overwritten by the native fallback.

The runner stops its app/database, removes its database files and password file, restores process settings and retains ignored diagnostic logs. Browser trace/video recording is disabled. Synthetic-data layout captures go to `target/els58-layouts`; inspect them before claiming visual acceptance. See the [ELS-58 evidence](../reports/sprint-5/els-58-evidence.md) for actual results and limits.

## ELS-60 live overview

The Overview placeholder is replaced by real independently loaded inventory, active-loan and overdue summaries, recent borrowing records and bounded borrower-label lookup. Counts require full validated snapshots; a failure is explicitly unavailable. Refreshes use manual/focus/visible polling, mutation invalidation and the Beirut day boundary. See [the ELS-60 handoff](../docs/frontend/els-60-overview-handoff.md) for sources, non-atomic refresh semantics, exact query/link ownership and verification limits. The Borrow action is the approved route handoff to the pending lending form, not a claim that ELS-59 is delivered. The synthetic shared-component gallery moved to a browser-test fixture outside the application build entry.


## Consolidated lending and acceptance

ELS-67 completes the Loans route and consumes the existing student selection, exact-ID client and server conflict/date/history rules. See the staff guide and reports/sprint-5/els-67-evidence.md. The packaged suite now covers both Chrome/Chromium and Firefox with real PostgreSQL and pinned axe-core 4.14.1; CI installs both engines and the temporary axe tool. It has no Vite proxy. Install temporary Lighthouse 13.6.0 and axe-core under target/audit for the optional local audit script; application dependencies remain unchanged.

The packaged runner defaults to the full browser suite. Grep explicitly scopes a targeted rerun; AuditOnly explicitly runs the audit script without pretending to rerun browser cases. The retained JSON/PR evidence distinguishes those modes. Report rendering uses tools/release/render-final-report.py with ReportLab and pypdf; render/inspect the PDF before submission.

## Separate container build

ELS-68 adds frontend/Dockerfile and an allowlisted frontend build context. Node builds the SPA; a non-root Nginx process serves it and proxies API/health requests unchanged to app:8080. The root Dockerfile builds only the Java backend. The packaged runner requires both Image and FrontendImage. See [the deployment guide](../docs/deployment/separate-containers.md).
