# ELS-58 Students and borrower-selection handoff

Owner: Mostafa Younes. Reviewer: komayl-dbouk. Consumer: ELS-59. This handoff supplies student selection and maintenance; lending/returns remain their owning cards.

## In-memory selection

Import `borrowerSelection` from `frontend/src/features/students/selection.ts`. Subscribe with React `useSyncExternalStore(borrowerSelection.subscribe, borrowerSelection.snapshot, () => null)`. The snapshot is either null or the existing validated three-field Student (`id`, `name`, `email`). IDs remain branded canonical decimal strings. `select(student)` and `clear()` update subscribers synchronously; signed-out callers cannot select a borrower. Authentication generation changes/sign-out clear selection even when the Students route is unmounted.

Selection survives navigation within the signed-in tab, not reload or a new tab. Nothing is stored in localStorage, sessionStorage, URLs or persistent caches. A selection is not a reservation or proof that the record still exists. Before a future lending review, refresh through shared `apiGet`/`student` on `/api/students/{id}`; handle 404 as unavailable and keep IDs exact. Future LoanWrite serialization uses the shared `idToken`, not Number or a string-valued legacy wire ID. No loan action is implemented by ELS-58.

## Shared reads and cache keys

All network access uses ELS-56's shared boundary and validators. `queries.ts` defines:

- `students:directory:<encodeURIComponent(trimmed query)>:<page>:<size>` for bounded pages; query case is preserved in the key to avoid making assumptions about database Unicode case mapping.
- `student:<canonical id>` for validated GET-by-ID or authoritative successful/verified mutation values.
- A stable per-mounted-component `students:search:<instance>` queryKey supersedes older search requests. Inspection has its own queryKey and AbortSignal. No request per directory row is made.

The server owns ordering and complete matching totals. Page/size are bounded safe integers; IDs and potentially large total counts never pass through Number. Directory query changes reset page and debounce 200 ms; one-character/overlength queries do not issue a read. A cache revision change prevents old responses repopulating data after invalidation; the mounted page refreshes when needed. Directory state is cleared/superseded immediately for a newer context, and authentication generation is checked before committing view state.

When multiple reference labels are needed on an ELS-59/61 visible page, use one bounded `/api/students/lookup?ids=...` call and shared `studentLookup` (at most 50 raw IDs). Use canonical ID strings for cache keys, BigInt only if numeric ordering is needed, and represent missing/failed references as unavailable. Do not implement one GET-by-ID per history row or download the directory for client filtering. ELS-58's directory already receives complete Student labels in each bounded page.

## Mutation and recovery

Student create/update pass only name/email through `apiMutate` with `student`. Mutation keys are `student:register` and `student:edit:<id>`; an immediate local pending ref supplements shared duplicate prevention. Raw limits are checked before normalization; server-normalized responses remain authoritative. Successful/uncertain writes invalidate `students:`, `student:`, `loans:`, `overdue:` and `overview:` through the shared client. Refresh current directory context after save, even when the edited record no longer matches it. Update an existing selected borrower only when its ID matches; a successful registration selects the new borrower.

Recoverable errors keep the draft, expose a safe summary linked to fields and return focus predictably. Closing a pending form does not cancel or repeat a write; the page retains pending/result feedback. Sign-out clears the route's private form state. A `WRITE_OUTCOME_UNKNOWN` blocks another write and field changes until an explicit verification read: existing edits use GET-by-ID; registration uses a bounded exact-email search followed by GET-by-ID for a found match. A matching authoritative record confirms current values, not who committed them. A missing/nonmatching verification does not prove nothing committed; an explicit acknowledgement is required before enabling a new attempt, and no request is replayed automatically.

## Integration and verification

Feature-owned CSS remains scoped under students classes and uses existing tokens/components. `frontend/browser/students.spec.ts` supplies controlled-response/browser checks; `students.real.ts` supplies real browser/API/SQL oracles via `sql.ts`, preserving decimal tokens. `playwright.students.config.ts` reuses the accepted real boundary configuration. The existing Docker runner gains only a default-preserving TestConfig parameter. `run-student-browser.ps1` delegates to it or provisions a task-owned native PostgreSQL 17.5 fallback when supplied PostgresBin; it records isolated targets and cleans only its own process/data.

No dependency or lockfile change is introduced. Coordinate current frontend distribution/source-inventory policy with ELS-63 before final delivery; backend src/POM and original legal material remain untouched. Final exact-source results and limits are recorded in [ELS-58 evidence](../../reports/sprint-5/els-58-evidence.md).
