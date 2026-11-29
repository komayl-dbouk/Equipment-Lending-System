# Frontend data, route and component contract

Status: ELS-53 frontend blueprint with ELS-54 student reads implemented in the backend. Existing legacy data operations, DTO fields, error bodies, dates, locks and history invariants remain unchanged. The shared browser/security boundary is merged through ELS-56; production packaging and broader integrated acceptance remain ELS-63/64. See [accepted API](../api/contract.md) and [ADR 004](../decisions/004-frontend-delivery-and-browser-access.md).

## Routes and ownership

| Route / module | Owner/card | Data and responsibilities |
| --- | --- | --- |
| `/signin`, AuthProvider, credential closure | Chalhoub / ELS-56 | Existing protected GET validates ephemeral Basic; no invented login/session endpoint; full clear/cancellation on sign-out/401. |
| AppShell, navigation, components/tokens | Chalhoub / ELS-55 | Responsive sidebar/bottom navigation, route guard, focus, dialogs, input/error/badge/live-region conventions; no feature-owned ad hoc fetch client. |
| `/overview` | Chreif / ELS-60 | Available = count of full equipment snapshot with available=true; on-loan = count of full loan snapshot with returnDate=null; overdue = `/api/loans/overdue` length. Partial/failed snapshots show unavailable states, never zero or invented trends. ELS-60 refreshes on visible polling/focus, invalidation and Beirut midnight; sources and filtered links are detailed in els-60-overview-handoff.md. |
| `/equipment` | Komayl / ELS-57 | Existing GET/POST/PUT/DELETE equipment. Search/category/page controls are explicitly local over the loaded full snapshot; preserve server availability flags, no invented server pagination/search. |
| `/students` | Mostafa / ELS-58 | Proposed bounded GET search plus existing create/get-by-ID/update. No student deletion. |
| `/loans` with state/studentId/equipmentId query | Mostafa / ELS-59; Komayl / ELS-61 | Existing loan create/return/list/overdue. A state tab is local filtering unless a documented server operation supports it. Student/equipment filters retain AND semantics. No loan edit/delete or unsupported detail route. |
| Production shell/assets/proxy | Chalhoub / ELS-63 | Same-origin serving and safe deep links; protected API failures never become HTML. |

Proposed implementation tree: `frontend/src/app/{router,auth,query-cache}`, `shared/{api,ids,dates,ui,tokens}`, `features/{overview,equipment,students,loans}`. Shared API/ID/date/UI ownership stays with ELS-55/56; feature owners use it, not competing credential/error/cache implementations. Lending service owns business rules; UI does not duplicate repository authority.

## ELS-54 additions: implemented backend wire contract

### Bounded student directory/search

`GET /api/students?q=<text>&page=0&size=20`, staff-protected. This is additive to existing student routes and keeps the three-field Student DTO.

| Parameter | Rule |
| --- | --- |
| `q` | Optional; raw maximum 254 characters, trim then case-insensitive literal substring over normalized name/email; empty means bounded browse. Nonempty normalized q must have at least two characters. SQL `%` and `_` are literal search text, not caller-provided wildcards. Parameterize the query. |
| `page` | Optional default 0, integer 0–10000; reject signs/fractions/overflow/non-numeric text consistently with query validation. |
| `size` | Optional default 20, integer 1–50. Bounded result and count query; do not fetch all borrowers then page in Java. |
| Order | Case-normalized name ascending, then numeric id ascending as the unique tie-breaker. An out-of-range page returns empty items with truthful totals. |

Exact response: `{ "items": [Student], "page": 0, "size": 20, "totalElements": 6, "totalPages": 1 }`. Empty matches: items=[], totalElements=0, totalPages=0. Totals describe the complete matching server query, not the visible page. Invalid parameters return `400 VALIDATION_FAILED` with the same six-field error body. Missing/invalid access returns the accepted `401 UNAUTHORIZED` before query execution. No unknown borrower 404 is invented for a search that finds nothing.

### Bounded borrower-reference lookup

`GET /api/students/lookup?ids=201,202`, staff-protected. Required comma-separated positive 64-bit integer IDs, at most 50 raw entries and 1049 raw characters; reject empty entries/invalid IDs, deduplicate valid entries. Fetch in one bounded repository query. Response: `{ "items": [Student], "missingIds": [integer] }`, both collections ordered by numeric ID. Missing requested rows are listed, not fabricated or turned into a global 404. Preserve current `/api/students/{id}` behavior; explicit `/lookup` route must not fall through to ID parsing.

This avoids one student request per loan row. Fetch at most one batch for the IDs on a visible history page, reuse successful directory/create/update results and cache by canonical ID. Equipment labels come from the existing equipment snapshot. If a reference lookup fails, show “Borrower details unavailable” with retry while retaining trustworthy loan dates/status; never label an ID as a person's name.

No new summary/projection endpoint or migration was added. The Java/PostgreSQL ELS-54 evidence covers the bounded queries, ordering/counts, literal wildcards, privacy/auth failures and old endpoint regression. Browser integration and its lossless-ID adapter remain ELS-56/64 acceptance work. If the declared data profile needs additional server pagination/projections, propose it explicitly before expanding the API.

## Lossless positive IDs and date-only values

Wire IDs remain JSON integer tokens and numeric path/query values as in the accepted API. In TypeScript every domain ID is a branded canonical decimal string: positive, at most `9223372036854775807`. Read response **text** through a tested lossless JSON parser (candidate [lossless-json](https://github.com/josdejong/lossless-json)), validate ID token text, then expose strings to React. Never call `Response.json()`, ordinary `JSON.parse`, `Number(id)` or parseInt on an untrusted ID before precision is preserved. Never convert an already rounded number back to a string.

Writes use the library's numeric-token/stringify facility (for example a validated LosslessNumber), not `JSON.stringify(BigInt)` or string-valued legacy DTO IDs. Encode canonical decimals in URLs. UI compares IDs as strings; numeric ordering uses validated BigInt internally where needed. Counts/page values must also be validated: only explicitly bounded safe integers become JS numbers; preserve/display a larger total losslessly.

Mandatory adapter cases: 1, 9007199254740991, 9007199254740992, 9007199254740993 and 9223372036854775807 round-trip exactly through read, selection, cache, path, filter and mutation serialization. Reject zero, negative, max+1, fractions, expanded/exponent/stringly mutation representations and invalid raw token syntax. The prototype stores decimal strings and demonstrates selection; it does not claim to test real wire parsing/serialization.

Dates remain strict four-digit `YYYY-MM-DD` calendar strings. Validate a real calendar day and transport unchanged; do not parse them as an instant and shift them through local/UTC time. Beirut defines overdue: returnDate=null and dueDate strictly before today's Beirut day; due today/returned are excluded. Obtain the day from a single Asia/Beirut clock utility, re-evaluate at that calendar boundary and refresh authoritative results. Format a date using its year/month/day parts. Browser date-input defaults may be today, but borrowing/return historical/future dates remain permitted by the actual contract: due>borrowing and return>=borrowing; do not add a future-date ban.

## Requests, cache and recovery

One ELS-56 client owns text parsing, status/code mapping, abort/stale-response handling and credential omission. Keys include normalized query, filters and page; ignore old results after a newer search, route change or sign-out generation. Directory search debounces 200ms with cancellation; manual submit can run immediately. Reads have a 10s timeout and at most one explicit bounded network retry. Never automatically retry or replay a mutation; a 15s timeout/disconnect can mean an unknown committed result. Show “We couldn’t confirm the result; check the latest history before trying again” and offer a safe GET verification step.

Disable duplicate submit while pending; preserve the user's draft on validation/conflict/network error. After create/update student: invalidate matching directory pages and update ID cache. Equipment mutation: invalidate equipment list and overview. Borrow/return: invalidate availability, all relevant history/state filters, overdue and overview. Refresh on window focus only for stale reads (30s proposed cache freshness), without discarding open drafts. No availability result is a reservation; final 409 conflict remains authoritative.

| Failure | User-facing recovery |
| --- | --- |
| 400 field/business | Inline safe field messages and a focusable summary. Preserve draft; map strict date/normalization limits to the accepted fields. |
| 401 | Clear credentials/private cache, cancel requests, sign in again. No automatic POST/PUT/DELETE replay. |
| 403 | Explain access cannot be verified for this request; offer sign-in/retry after inspecting origin policy. No disabling security to recover. |
| 404 | Item/borrower/loan no longer available; refresh context. A valid empty history/search is an empty result, not a missing-record error. |
| 409 duplicate email/code | Focus the conflicting field; offer existing-record lookup. Preserve draft. |
| 409 unavailable item / already returned / protected history | Refresh authoritative availability/history, explain the current state and offer a valid alternative. Never overwrite return history or retry deletion blindly. |
| 500/network | Safe generic message, retry for reads; explicit uncertain-outcome recovery for writes. Never surface SQL, traces, rejected private values or Authorization. |

Server error bodies remain exactly timestamp/status/code/message/path/fieldErrors. Keep safe business codes internally for mapping; the product does not lead with raw IDs, SQL or implementation details. Do not invent a request-id/audit-event field or promise backend idempotency that does not exist.
