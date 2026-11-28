# Equipment Lending staff shell

ELS-55 provides a static React/TypeScript staff-shell foundation. It deliberately contains no API client, authentication flow, token storage, feature records, or operational actions. ELS-56 owns sign-in and the shared data boundary; ELS-57 through ELS-61 own feature screens and workflows.

## Run and verify

Use Node 22.22+ (Node 26.13.0 was used locally) and `npm.cmd` on PowerShell:

```powershell
cd frontend
npm.cmd ci
npm.cmd run test
npm.cmd run build
npm.cmd run browser:test
```

`browser:test` uses the locally installed Chromium browser supplied by Playwright. Its screenshots are visual regression fixtures, not production assets.

## Component handoff

- `src/app/AppShell.tsx` owns the desktop sidebar and mobile/tablet bottom navigation.
- `src/shared/ui` owns reusable button, icon action, field/error, card/data wrapper, badge/live notice, state, and native-dialog components.
- Route modules are intentionally placeholders. Replace the empty state only when the owning feature card and contract are accepted.
- IDs returned by future APIs must remain strings: numeric decimal identifiers and calendar-date strings must not be coerced. The future ELS-56 shared client boundary must own fetch, error mapping, cache invalidation, and session-aware requests.

## Direct dependency inventory

The lockfile is the complete transitive inventory. Direct packages are pinned exactly in `package.json`: React/React DOM 19.3.1 (MIT), React Router 8.5.3 (MIT), Vite 8.4.0 (MIT), plugin-react 6.3.0 (MIT), TypeScript 7.0.2 (Apache-2.0), Vitest 5.1.2 (MIT), Testing Library packages (MIT), jsdom 31.0.1 (MIT), and Playwright 1.65.1 (Apache-2.0). This client inventory is separate from the existing backend notice inventory.
