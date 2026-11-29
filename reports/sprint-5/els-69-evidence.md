# Committed workspace readiness for accessibility audits

Owner: Hussein Chreif. Card: ELS-69. Branch: ELS-69-navigation-contrast. Reviewer: Hussein Chalhoub. Base: merged main ec76f06. The post-merge [main pipeline](https://github.com/komayl-dbouk/Equipment-Lending-System/actions/runs/46277829043/job/141393003156) passed 17 of 18 packaged cases, then reported contrast failures on the previous Overview and new Equipment sidebar labels. The earlier PR pipeline had passed. Workflow state is not substituted for this failed main result.

## Finding and correction

The audit accepted any visible main h1 plus the synthetic camera heading as proof of Equipment readiness. Overview already displays that same camera name in its recent-loan heading. The checks could accept the previous screen while navigation was pending and allow the asynchronous audit to overlap a route/active-link change. The generic h1 check did not identify the intended workspace. Removing the navigation background transition in ELS-67 did not resolve this readiness defect; that earlier explanation was incomplete.

The shared browser-test readiness guard now requires the intended pathname, that workspace's exact level-one heading and its active navigation link before auditing. Existing record-data readiness checks remain. Every full WCAG-tagged axe scan is retained; it also records and checks pathname/heading before and after scanning. Violation diagnostics now retain actual check data, including foreground/background/ratio when supplied, rather than just selector names. No application CSS, product behavior, backend code, security rule, schema, dependency or Docker configuration changed.

## Deterministic regression and negative controls

Eight unchanged Chrome audit repetitions passed locally, so this run is not claimed to reproduce the intermittent CI contrast result. An initial cold lazy-chunk experiment showed the loading fallback rather than retaining Overview; its two failed assumptions are recorded as diagnostic exploration, not as proof of the root cause.

The final regression deliberately holds navigation at its click boundary while the real Overview remains visible with the real seeded camera heading. Both old readiness predicates are demonstrably satisfied. Against the old extracted guard, the new assertion failed in Chrome and Firefox because the readiness promise resolved on the wrong screen. With the correction, that guard rejects the held previous route; releasing navigation lets it accept the actual Equipment page. The 250ms negative-control timeout checks rejection of a deliberately blocked route; it is not a sleep added to make the audit pass.

After valid readiness, the regression injects deliberately low-contrast sidebar colors in that isolated test page. Axe must detect the navigation contrast fault. The temporary style is removed in finally, and the restored page must produce zero contrast violations. Thus the correction does not hide actual styling defects or weaken the axe rules. These are controlled test-only navigation/style faults; real API, image and PostgreSQL state remain in use.

## Executed verification

- Complete packaged Chrome/Firefox suite: 20 passed. Existing lifecycle, independent SQL, concurrency, unknown-write recovery, exact identifiers, authentication/proxy checks, keyboard/layout and all 24 normal page/width axe scans remain enabled. Both new controlled readiness/contrast regressions passed.
- Eight additional corrected Chrome audit repetitions passed, covering 96 normal screen/width scans with no retries, excluded rules or violations.
- Strict TypeScript and 84 frontend tests passed. Product source and compiled assets are unchanged; no snapshot update was needed.
- Both offline Maven profiles passed: 200 unit/controller tests and 201 PostgreSQL integration tests, with zero failures/errors/skips. The database profile used a new owned tmpfs els69_test database on loopback 15469 and private process credentials; its container was removed.
- The unchanged ELS-68 frontend/backend images were reused for local browser validation because this patch changes only the test harness/evidence. CI rebuilds the images from the committed revision and runs all delivery/release checks.

Commands used supported Node 24.22.3, Java 17, Maven Wrapper 3.9.11, the existing Chrome/Playwright Firefox cache and PostgreSQL 17.5. Representative commands:

```powershell
.\mvnw.cmd -o --batch-mode --no-transfer-progress verify
.\mvnw.cmd -o --batch-mode --no-transfer-progress -Pdatabase-test verify
.\tools\validation\run-packaged-browser-smoke.ps1 -NodeExe $reviewNode -Image els68-backend -FrontendImage els68-frontend -Port 18169 -BrowserChannel chrome -EvidencePath target/els69-green-results.json
```

The ignored diagnostic copy of the owned runner adds Playwright --project=chrome-packaged --repeat-each=8 with grep 'packaged screens pass'. It retains the same resource isolation and cleanup, changes no assertions, and is not a retry or a full-suite claim. Baseline/red/green/stress logs remain under target/els69-*. The tracked validation JSON retains sanitized outcomes, scope and selected LF-normalized input identities. Final exact-head CI and source export are recorded in the PR/Jira handoff, separately from local modified-tree results. No user data, private configuration, Subject input, human approval or Moodle submission is changed or inferred.

The committed runner also exposes validated RepeatEach (1-10, default 1) and records repeat/filter scope on success and failure. Filtered results explicitly claim only filtered checks. After the complete suite, CI runs both affected cases three times per engine (12 targeted cases, including 72 normal page/width scans), retaining its separate JSON/log. This does not replace the full suite or retry failures. The same 12 targeted cases passed locally, including all 72 normal screen/width scans and both controls in each repetition. Seventeen helper tests and ten source guards also passed. The command uses grep 'workspace readiness|packaged screens pass' and RepeatEach 3; actual results are retained in the validation JSON.
