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

The Playwright checks default to bundled Chromium, with optional `ELS_BROWSER_CHANNEL` for installed Chrome/Edge; no fixed workstation path remains. Baseline screenshots live in `frontend/browser/shell.spec.ts-snapshots/` and represent synthetic foundation content only. Existing visual baselines cover Windows/Chrome; other operating systems require their own inspected baselines.

## Review corrections

Each route has its own keyed error boundary; navigating away from a failed lazy route can load a healthy route. Explicit retry reloads the current page so a rejected React lazy import can be attempted again. This recovery currently contains no operational draft; later feature owners must handle draft preservation deliberately.

Dialog title IDs are instance-specific. Icon actions honor pending/disabled state and expose busy state without forwarding a bogus DOM attribute. Fields support explicit IDs and combined help/error descriptions; the example summary now focuses its real input. Mobile navigation labels meet the accepted 14px task-label minimum. Equipment and Students placeholders point to ELS-57 and ELS-58 respectively. New component/browser regressions cover these behavior corrections; final observed results are recorded in the evidence.
