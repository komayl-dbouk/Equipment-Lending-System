# ELS-58 Student directory evidence

Owner: Mostafa Younes. Required reviewer: komayl-dbouk. [Jira ELS-58](https://equipment-lending-system.atlassian.net/browse/ELS-58).

## Source and authorization

Fetched and fast-forward pulled latest origin/main before creating ELS-58-student-directory at `144890c86780ca3e30ab4c5dbec7bcd101470887`. Existing ELS-47 branch/worktree/private configuration were preserved. ELS-54 PR 30 and ELS-56 PR 32 are merged with recorded human approvals; [merged-main CI passed](https://github.com/komayl-dbouk/Equipment-Lending-System/actions/runs/46195679980). The user explicitly approved the source-grounded ELS-58 plan before implementation; Jira moved to In Progress. ELS-63 coordination is recorded in Jira comment 10193.

## Implemented behavior

Replaces the Students placeholder with bounded server browse/search, exact page metadata, 200 ms debounce, cancellation/generation guards, GET-by-ID inspection and an in-memory selected-borrower summary. Register/edit use the shared mutation boundary, preserve raw drafts/errors, prevent duplicate submissions, invalidate related views and handle uncertain outcomes through read verification. The [ELS-59 handoff](../../docs/frontend/els-58-student-directory-handoff.md) documents state/cache/reference contracts. No backend rule, endpoint, schema, dependency, lockfile or shared auth/cache implementation is changed.

## Verification in progress

Observed preliminary checks: 54 component/unit tests passed; all 17 existing-plus-student controlled browser tests passed in installed Chrome; production typecheck/build passed after correcting a test-library option. Standalone Java 17 Maven verify passed 200 tests. These are preliminary source checks, not final exact-head CI or complete real-data acceptance.

The default Node 20 was unsupported. A portable Node 24.22.3 archive was obtained from the official distribution and matched against published SHA-256 before use. The unchanged lockfile installed successfully. Docker health probes timed out, including the user-requested retry; no unrelated engine restart/prune was performed. A task-owned native PostgreSQL 17.5 fallback and pinned Playwright Firefox are being prepared so persistence proof can proceed. Real browser/API/SQL results, screenshot inspection, required database profile, final source/CI and cleanup will be filled with actual outcomes.

## Limits

ELS-57, ELS-59 and ELS-63 implementations remain separate. Production same-origin packaging and instructor-facing ELS-66 actions are not inferred from local feature verification. No approval, merge, effort, meeting or unexecuted test is claimed.
