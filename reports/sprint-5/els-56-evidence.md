# ELS-56 secure browser/client correction evidence

Owner: Hussein Chalhoub. Named human reviewer: Komayl Dbouk. Reviewed original head: `edf3f1a26118291c16f9818cb87dab40e54259ef`; base includes merged ELS-55 `4fa4b1f3f4b78ed1d60ca53f965fab6582f7ea24`. The project lead authorized fixing the reproduced blockers. This record supersedes the original subset-only evidence; it does not claim human approval or a merge.

## Corrected behavior

- Loopback Vite development `/api` proxy reaches the actual existing backend while preserving browser headers. The trusted application origin is forwarded by Compose. Production SPA packaging remains ELS-63.
- Credential attempts remain unverified until a protected read succeeds. A replacement attempt clears the previous identity even if its input is invalid. Password form values are cleared promptly. Sign-out is available at 360/768/1440px and clears requests, access and private cache; Back/reload do not restore application access.
- 401 rejection clears access before body parsing or cancellation, including malformed/HTML/broken bodies. Safe recognized business codes and field associations survive; arbitrary server/private messages do not become product errors.
- Shared POST/PUT/DELETE requests serialize exact ID tokens, block a duplicate pending action, use a 15-second timeout and never replay a write. A lost/invalid success response is explicitly uncertain and requires authoritative verification. No server idempotency or reservation is invented.
- Reads enforce a 1 MiB streaming limit, cancel excess data and do not retry size/protocol/HTTP/cancellation failures. One transient network retry is permitted. Query supersession, caller/route cancellation, authentication generation and cache revisions prevent old data from replacing newer data or repopulating invalidated state. Cache entries expire after 30 seconds. Mutation invalidation always includes related domain views, even if the caller omits their prefixes.
- Runtime DTO validators retain exact Student/Equipment/Loan/reference fields. Large totals remain decimal strings, bounded page metadata becomes safe integers, and wire IDs must originate as integer tokens. Calendar strings preserve valid years below 100; Beirut day calculation is separate from transport.

## Actual verification

Windows environment: Node 24.22.3, Playwright 1.65.1, installed Chrome 158.0.8127.37, Playwright Firefox 159.0, Java 17.0.12, Maven Wrapper 3.9.11 and cached PostgreSQL 17.5. Missing Firefox and its small support tools were installed under the repository's ignored browser cache; no runtime dependency versions changed.

| Command / target | Observed result |
| --- | --- |
| `node node_modules/typescript/bin/tsc -b` and `node node_modules/vite/bin/vite.js build` from frontend | Passed. Initial entry JS 105.95 kB gzip plus a small runtime/lazy chunks, below the proposed 250 KiB budget. No Lighthouse or production-latency claim. |
| `node node_modules/vitest/vitest.mjs run` | 44 tests passed across six files. Covers nonambient options, unverified attempts, malformed/broken-body 401 clearing, safe errors, network-only bounded retry, streaming cancellation, stale/sign-out/invalidation races, write serialization/pending/no-replay/timeouts, exact metadata and strict dates. |
| `ELS_BROWSER_CHANNEL=chrome ...playwright... test --reporter=line` | Eleven intercepted visual/component browser tests passed. Three updated sign-out screenshots were visually inspected at 360/768/1440px, then checked without snapshot updates. The interception is explicitly not backend proof. |
| `tools/validation/run-browser-boundary.ps1` with supported Node/Java/cache paths | Ten real browser/proxy/Spring/PostgreSQL tests passed: five in Chrome, five in Firefox. No protected-read response is mocked in this suite. |
| `mvnw.cmd -o --batch-mode --no-transfer-progress verify` | 200 unit/controller tests passed, zero failures/errors/skips. |
| `mvnw.cmd -o --batch-mode --no-transfer-progress -Pdatabase-test verify` | 200 unit/controller and 200 PostgreSQL integration tests passed, zero failures/errors/skips. Includes the additional browser-header rejection matrix and independent no-write count. |
| `python -B tools/demo/test_demo_helpers.py` | Fifteen helper safety regressions passed. |
| `python -B tools/release/test_prepare_submission.py` | Ten release guard regressions passed. |

### Real boundary oracles

The reproducible helper owns a fresh PostgreSQL container and synthetic `els_pr32_browser` database, a built Spring app on loopback 18132, Vite on 14132 and a controlled attack origin on 14133. Disposable credentials exist only in child-process environment memory; tests disable trace/video capture. The helper restores environment settings and stops only its own app/container; Playwright stops its own web servers. SQL cleanup targets only the suite's synthetic identifiers.

Observed browser-generated metadata on successful protected reads; checked missing/wrong access, cleared password input, empty local/session storage, mobile sign-out, Back and reload. Borrowed using student ID `9223372036854775807` and equipment ID `9007199254740993`; verified exact unquoted request tokens and independent SQL values for references and all dates. Returned the original loan, then proved a duplicate return could not overwrite the recorded date.

Native authenticated JSON creation remained compatible. Real same-site, cross-site and opaque/null-origin form attempts were rejected; independent SQL counts did not change. An ambient HTTP-auth challenge was deliberately established in each browser context: an include-mode protected read succeeded, an omit-mode read returned 401, and the application stayed signed out after clearing access.

For uncertain writes, the test relay sends a real request with explicit trusted browser headers, asserts 201, then drops the response. The client reports WRITE_OUTCOME_UNKNOWN, issues exactly one attempt, and independent SQL proves one committed row. This controlled relay is HTTP fault evidence; browser-generated header evidence comes from the separate direct browser cases.

## Actual failures and corrections

The first patch was rejected because it attempted duplicate operations on one path; no partial patch was treated as applied. An initial compiler invocation used the repository root instead of frontend and did not run a check. New regressions exposed a 401 reporting error after clearing authentication changed the generation; cleanup remains immediate and now returns the intended safe Unauthorized failure. A Back-navigation test initially left the application for about:blank because it had created no prior protected history entry; it now creates that entry before checking access clearing. Visual inspection caught a local text-encoding regression in navigation symbols; explicit Unicode source escapes restored them before baselines were accepted.

The first lost-response relay did not commit a row because interception did not preserve the required browser-shaped metadata; the independent SQL assertion correctly failed. The relay now supplies those headers explicitly and checks 201 before dropping the response. The complete real suite then passed in both browsers and was rerun after final client changes. Failed attempts are not passing evidence.

## Release and acceptance boundary

The correction implementation commit, regenerated source-bound notice inventory and exact candidate export are recorded with their SHA in the PR/Jira after execution. Existing GitHub CI runs backend/package/release checks, not the new frontend/browser suites; those local results must not be inferred from its badge. Exact-head CI is followed separately after pushing. Original upstream legal bytes, Subject, credentials and generated runtime artifacts remain outside this change's staged source.

These tests establish the selected local development browser/client boundary on the two recorded engines. They do not revoke shared credentials, guarantee memory/native-cache erasure, certify XSS immunity/remote TLS, implement feature screens or prove production SPA hosting. ELS-63/64 retain packaging and integrated feature acceptance. Peer review remains human work, not a passing-test inference.

Exact verified implementation/build-input revision: `b8abc14c250006b1b46bfe2eb9437c861e008a96`. Notice collection from the built JAR completed for 72 artifacts; all 116 original legal-material hashes matched existing preserved bytes. The first collection stopped on missing exact Boot tooling; the pinned Boot tooling and Maven Wrapper artifacts were resolved from Maven Central into a task-owned supplemental repository, then collection passed. Only the inventory metadata/path references were regenerated; original legal files were not rewritten. The final documentation/inventory follow-up changes no `src/` or POM input. OpenAPI now records the browser-policy 403 on all thirteen protected operations. Final candidate/CI results are linked in PR/Jira at their actual head.
