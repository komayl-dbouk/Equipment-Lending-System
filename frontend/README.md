# Equipment Lending staff shell

ELS-55 provided the staff shell; ELS-56 adds a tab-local staff sign-in and the shared API boundary. Credentials are encoded only for explicit `fetch` Authorization headers and remain in a module closure: they are never persisted in browser storage, URLs, props, logs, or build settings. Sign-out cancels owned requests, clears that closure, and returns to `/signin`; it does not revoke the server credential or guarantee browser-memory/cache erasure.

## Run and verify

Use Node 22.22.2+, 24.15+ or 26+ within the supported engine ranges in `package.json`; these match the locked jsdom dependency. The corrections were verified with Node 24.22.3. Use `npm.cmd` on PowerShell:

```powershell
cd frontend
npm.cmd ci
npm.cmd run test
npm.cmd run build
npm.cmd run browser:test
```

`browser:test` defaults to Playwright's Chromium. Install that browser with `npx.cmd playwright install chromium` if it is absent (Linux hosts may also need Playwright's documented system dependencies). To use an already installed supported channel instead, set `$env:ELS_BROWSER_CHANNEL = 'chrome'` or `'msedge'` before the command. The test server uses the same Node executable as Playwright; no workstation-specific executable path is committed. The passing local correction run used installed Chrome, without a browser download.

Screenshots are visual regression fixtures, not production assets. Playwright keeps platform-specific baselines because system fonts/rendering differ. The committed baselines were visually inspected on Windows/Chrome; a different OS must generate and review its own baselines before claiming visual acceptance there. Do not silently update baselines to hide an unexpected regression. Local dev-server deep links are not proof of packaged Spring routing, which belongs to ELS-63.

## Component handoff

- `src/app/AppShell.tsx` owns the desktop sidebar and mobile/tablet bottom navigation.
- `src/shared/api` owns credential construction, request cancellation, lossless numeric-token parsing, branded IDs, date-only utilities, and safe request errors. Future feature cards must consume this boundary rather than call `fetch` directly.
- `src/shared/ui` owns reusable button, icon action, field/error, card/data wrapper, badge/live notice, state, and native-dialog components.
- Route modules are intentionally placeholders. Replace the empty state only when the owning feature card and contract are accepted.
- IDs returned by APIs remain canonical decimal strings and calendar-date strings remain date-only values; they must not be coerced through JavaScript numbers or instants.
- `Field` accepts a stable caller ID for error-summary links and merges help/error descriptions. Each `Dialog` has a unique title ID, including when another closed dialog remains mounted. Both button forms disable pending actions. Route boundaries reset on navigation; explicit error retry reloads the current route to clear a rejected lazy-import cache. Future feature owners must account for unsaved drafts before reusing this full-page recovery behavior.

## Direct dependency inventory

The lockfile is the complete transitive inventory. Direct packages are pinned exactly in `package.json`, including lossless-json 4.3.4 (MIT) for numeric-token parsing. This client inventory is separate from the existing backend notice inventory.
