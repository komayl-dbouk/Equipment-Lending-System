# Equipment Lending staff shell

ELS-55 provides a static React/TypeScript staff-shell foundation. It deliberately contains no API client, authentication flow, token storage, feature records, or operational actions. ELS-56 owns sign-in and the shared data boundary; ELS-57 through ELS-61 own feature screens and workflows.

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
- `src/shared/ui` owns reusable button, icon action, field/error, card/data wrapper, badge/live notice, state, and native-dialog components.
- Route modules are intentionally placeholders. Replace the empty state only when the owning feature card and contract are accepted.
- IDs returned by future APIs must remain strings: numeric decimal identifiers and calendar-date strings must not be coerced. The future ELS-56 shared client boundary must own fetch, error mapping, cache invalidation, and session-aware requests.
- `Field` accepts a stable caller ID for error-summary links and merges help/error descriptions. Each `Dialog` has a unique title ID, including when another closed dialog remains mounted. Both button forms disable pending actions. Route boundaries reset on navigation; explicit error retry reloads the current route to clear a rejected lazy-import cache. Future feature owners must account for unsaved drafts before reusing this full-page recovery behavior.

## Direct dependency inventory

The lockfile is the complete transitive inventory. Direct packages are pinned exactly in `package.json`: React/React DOM 19.3.1 (MIT), React Router 8.5.3 (MIT), Vite 8.4.0 (MIT), plugin-react 6.3.0 (MIT), TypeScript 7.0.2 (Apache-2.0), Vitest 5.1.2 (MIT), Testing Library packages (MIT), jsdom 31.0.1 (MIT), and Playwright 1.65.1 (Apache-2.0). This client inventory is separate from the existing backend notice inventory.
