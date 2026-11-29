# ELS-58 PR handoff

Title: ELS-58 implement bounded student directory and borrower editing

Base: main. Head: ELS-58-student-directory. Reviewer: komayl-dbouk.

GitHub integration rejected automated PR creation with 403 `Resource not accessible by integration`. The branch is pushed; use the description below in the [new PR form](https://github.com/komayl-dbouk/Equipment-Lending-System/compare/main...ELS-58-student-directory?expand=1). Reviewer selection and exact-head CI remain pending until the PR exists. ELS-58 stays In Progress until publication makes it reviewable.

## Description

I replaced the Students placeholder with a bounded, searchable directory and register/edit forms. Staff can inspect and select a borrower, retain drafts after recoverable errors, and verify an uncertain write before explicitly trying again.

I reused the merged shared API/UI boundary, kept IDs and totals exact, added debounced/cancelled reads and sign-out guards, and invalidated dependent labels/views after writes. Borrower selection stays in memory; the ELS-59 handoff documents its lifetime and cache contracts. I preserved backend rules, existing security tests, dependency/lockfile inputs and original legal material.

Validation:
- 55 component/unit tests, production typecheck/build and 17 controlled Chrome browser checks passed.
- Java 17 standalone Maven verify passed 200 tests; the PostgreSQL profile passed 200 unit/controller plus 200 integration tests, with no failures/errors/skips.
- Real Chrome/Firefox checks passed: 10 existing security-boundary checks and 16 student browser/API/SQL checks. I reran all 16 student checks after the final layout/recovery changes.
- 10 release-guard tests and exact-source export/notice checks passed. I inspected real synthetic-data layouts at 360/768/1440 and long selected-borrower details.

Evidence: [acceptance results and corrections](https://github.com/komayl-dbouk/Equipment-Lending-System/blob/ELS-58-student-directory/reports/sprint-5/els-58-evidence.md), [sanitized results](https://github.com/komayl-dbouk/Equipment-Lending-System/blob/ELS-58-student-directory/reports/sprint-5/els-58-results.json), [ELS-59 handoff](https://github.com/komayl-dbouk/Equipment-Lending-System/blob/ELS-58-student-directory/docs/frontend/els-58-student-directory-handoff.md), [AI log](https://github.com/komayl-dbouk/Equipment-Lending-System/blob/ELS-58-student-directory/ai-log/els-58-student-directory.md).

Docker health timed out locally, so I used the documented task-owned PostgreSQL 17.5 fallback; its app/database stopped and data/password files were removed. Frontend results are local proof: the current GitHub workflow covers backend/release checks. Production same-origin packaging remains ELS-63; lending remains ELS-59. No human approval, merge or instructor submission is claimed.

[ELS-58](https://equipment-lending-system.atlassian.net/browse/ELS-58)
