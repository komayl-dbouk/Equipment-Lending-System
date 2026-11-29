# ELS-60 live overview handoff

Owner: Hussein Chreif. Human reviewer: Mostafa Younes (`younes285`). Base: merged ELS-56 `144890c86780ca3e30ab4c5dbec7bcd101470887`. The lead approved the concrete plan in chat before implementation. This document describes source behavior, not human PR approval.

## Data and scope

| Section | Complete source | Rule |
| --- | --- | --- |
| Available now | GET /api/equipment | Count available=true over the full accepted array; denominator is that complete inventory length. |
| Out on loan | GET /api/loans | Count returnDate=null over the complete history array. Returned loans remain in history. |
| Needs a follow-up | GET /api/loans/overdue | Length of the server's authoritative overdue array; no client UTC-day calculation replaces its rule. |
| Recent loans | Same complete loan history | Highest five numeric IDs descending, preserving signed-64-bit precision. These are borrowing records, not fabricated return/audit events; historical borrowing dates do not change creation order. |
| Overdue follow-up | Same authoritative overdue array | Earliest five due dates, numeric ID tie-breaker. Full total stays in the summary. |
| Item/borrower labels | Full equipment snapshot and bounded GET /api/students/lookup | Resolve only unique IDs in the combined visible rows (at most ten); missing/failed labels are explicitly unavailable rather than invented names or ID-as-name text. No per-row request loop. |

The three main sources complete independently and expose their individual refresh/loading/error state and latest successful time. They are separate API snapshots, not one atomic database snapshot. Every count requires a complete validated response within the shared streaming cap; failures/oversized payloads never become zero totals. A failed section clears its previous data instead of claiming stale data is current. Other sections stay usable. Genuine empty responses produce zeros and useful starting states.

## Refresh and privacy

Overview reads are fresh rather than served from a page-local cache. Refresh manually, on visible-window focus/visibility restoration, every 30 seconds while visible, after cache invalidation and at the next Beirut calendar-day boundary. The midnight scheduler handles zone offsets without converting loan dates into instants; unit checks cover both seasonal offsets and timer cleanup. Browser throttling may delay a background timer, so visibility restoration refreshes again.

The only shared-client addition is backward-compatible `cache.subscribeInvalidation(listener)`, fired by clear/invalidate, never by cache.set. The overview unsubscribes and aborts its own reads on unmount. Its per-instance query keys and AbortSignal prevent late results replacing newer refreshes. Shared authentication generation and cache-revision guards remain authoritative; sign-out/401 removes the private overview. Borrower labels refresh on an invalidation even if the visible IDs did not change. No private data enters persistent browser storage or logs.

## Route handoff to parallel owners

- ELS-57: `/equipment?available=true` requests an available-only inventory view; `/equipment` opens management for an empty inventory.
- ELS-59: `/loans?action=borrow` is the approved Borrow equipment handoff. It navigates to the existing lending workspace and explicitly says its form is not available yet. ELS-60 does not implement or claim the future borrowing form.
- ELS-59/61: `/loans?state=active`, `state=overdue` and `state=all`, with optional equipmentId/studentId together, preserve the intended drill-down scope and exact decimal IDs. A row's history link targets matching history, not an invented loan-detail endpoint.
- ELS-58: `/students` opens borrower lookup. The overview displays names only; reference emails are not needed in its UI.

The target URLs preserve their filters today; complete destination forms/filter consumption belong to their owners. This accepted dependency boundary is explicit in the UI and PR. Do not build a second API client in those screens. `cache.afterStudentChange`, equipment changes and loan mutations notify the overview through existing invalidation conventions.

## Presentation and verification

Own feature files live under `frontend/src/features/overview`; the route file only re-exports the feature. Local CSS uses the approved tokens, scoped SVGs, 180ms page entrance and 160ms count-change feedback, with reduced motion disabling both. Unchanged counts do not remount/reanimate on refresh. Controls have scroll margins so keyboard focus stays above mobile navigation. Counts provide polite named live status. Screenshots cover 360/768/1440px in real Chrome/Firefox with synthetic persisted records.

The old foundation's real-dialog browser checks remain executable in `frontend/browser/components.html` and its TSX fixture, outside the production build entry. No production debug route/auth bypass is introduced. The intercepted shell suite now uses deterministic time and complete empty API fixtures; its visual baselines are separate from real backend screenshots.

Use the existing `tools/validation/run-browser-boundary.ps1` after building the Java app to run the fourteen real browser/API/SQL cases, including the four new overview cases across both engines. The suite compares counts before/after committed return/borrow, tests due-today and returned-history exclusions, exact references, recent-record ordering, meaningful links, reduced motion, keyboard visibility, partial failure and 401 clearing. See the [evidence](../../reports/sprint-5/els-60-evidence.md). Production same-origin packaging and broader accessibility/performance acceptance remain ELS-63/64; no new backend endpoint/schema/dependency or chart was added.
