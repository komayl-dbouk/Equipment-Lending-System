# ELS-55 frontend foundation handoff

ELS-55 supplies a static React/TypeScript staff shell. It is intentionally a presentation and interaction foundation, not a second backend or a partial feature implementation.

## Ownership boundary

- ELS-55 owns the application shell, responsive navigation, routes, shared UI primitives, client-side accessibility behavior, and visual-regression checks.
- ELS-56 owns authentication, route authorization decisions, secure session handling, and the one shared API/data-client boundary.
- ELS-57 through ELS-61 own real student, equipment, lending, and return screens. They may replace a route placeholder only after their API contract is accepted.
- ELS-63 owns deployment packaging and CI integration for the client.

The foundation makes no network requests and stores no credentials, identifiers, or records. `src/app/auth-contract.ts` reserves a typed session-reader seam only; it does not decide access. Future API consumers must preserve backend decimal IDs as strings and calendar dates as supplied strings. Fetching, errors, shared cache/invalidation, and session-aware requests belong to the ELS-56 boundary.

## Shared components

`src/shared/ui` provides the components feature teams should reuse before introducing visual variants:

- `Button` and `IconButton`: 44px minimum target, pending/disabled state, accessible icon name.
- `Field` and `ErrorSummary`: linked input errors, invalid state, alert summary.
- `Card` and `ResponsiveData`: surface layout that switches from one column to two and then three columns.
- `StatusBadge`, `LiveNotice`, and `LoadingState`/`EmptyState`/`ErrorState`: status, polite announcements, and explicit non-data feedback.
- `Dialog`: native modal dialogue with Escape close, initial heading focus, tab containment, and focus restoration.

The shell uses the accepted token values in `src/styles.css`: a 232px desktop sidebar at 1024px and above, plus bottom navigation below that breakpoint. It honors reduced-motion preferences, avoids horizontal overflow at the reviewed widths, uses 16px body/input text, and retains visible keyboard focus.

## Local development and dependencies

Use `npm.cmd ci`, `npm.cmd run test`, `npm.cmd run build`, and `npm.cmd run browser:test` from `frontend` on PowerShell. The package lock pins direct and transitive client dependencies. Current direct license and version information is in `frontend/README.md`; it is an additive client inventory, not a replacement for the backend `third-party-licenses` inventory.

The Playwright checks use the locally installed Chrome executable, not an external CDN or hosted browser service. Baseline screenshots live in `frontend/browser/shell.spec.ts-snapshots/` and represent synthetic foundation content only.
