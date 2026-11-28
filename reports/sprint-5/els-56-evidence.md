# ELS-56 secure staff client evidence

Implemented the explicit browser-request boundary and initial shared client/auth foundation on the ELS-56 branch. Browser credentials are held only as an Authorization header in a module closure; sign-out aborts owned requests and clears the closure. The server uses `ELS_TRUSTED_APP_ORIGIN` rather than Host/forwarded headers and retains metadata-free native Basic JSON compatibility.

Observed checks:

- `npm.cmd run test`: 9 frontend tests passed.
- `npm.cmd run build`: passed.
- `npm.cmd run browser:test`: 8 Chrome browser checks passed at 360px, 768px and 1440px.
- `mvnw.cmd verify`: 200 tests passed with zero failures/errors/skips.
- `mvnw.cmd -Pdatabase-test verify`: 200 unit/controller and 199 PostgreSQL integration tests passed with zero failures/errors/skips.

Corrections: an initial npm command was run from the repository root and did not find a package manifest; no test ran. A first PowerShell Failsafe selector was unquoted and Maven rejected it before tests ran. Both commands were corrected. Full browser/Firefox, release-inventory, complete integration, and exact-head CI evidence remain pending.
