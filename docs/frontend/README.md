# Lend — staff experience blueprint

ELS-53 owner: Hussein Chreif. Human peer reviewer: Komayl Dbouk. Status: concrete design/contract proposal ready for human review after observed checks; no visual or security sign-off is inferred. The approved task authorizes preparing this work, not claiming a production frontend exists.

The original backend-only proposal remains a historical MVP. Sprint 5 adds a staff interface over the accepted single application. It excludes student accounts, reservations, fines, notifications, photo uploads, a second backend and institutional SSO. The backend checkpoint is retained; instructor-facing access/deadline/submission/receipt actions stay open in [ELS-66](https://equipment-lending-system.atlassian.net/browse/ELS-66), separate from frontend design. ELS-50 engineering acceptance follows merged PR #28 and actual Mostafa approval; no submission is inferred from that merge.

## Review the design

Run from the repository root:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory docs/frontend/prototype
```

Open `http://127.0.0.1:8765/`. Stop this task-owned server with Ctrl+C. No package installation, credential, Docker container or backend is required. The preview is not served from Spring's production resources or published externally. All fixtures are synthetic, date examples are fixed business dates, and all interactions are tab-local. Reload/reset restores fixtures. The top preview controls demonstrate loading, empty, error, success and access-required states; the disclosure is outside the proposed product chrome.

The prototype supports registration/editing, inventory search/category/availability, add/edit/history-safe delete, borrower selection, date validation, loan review/back, borrowing, returns, overdue/history filters, notifications, sign-in specimen and sign-out navigation. It uses string IDs including values beyond JS safe-integer precision. This proves a design interaction only, not real API parsing, authorization, SQL persistence or security acceptance. Production card owners must integrate and verify the actual service.

| Key screen | Desktop | Mobile |
| --- | --- | --- |
| Overview | [Desktop](screenshots/overview-desktop.png) | [Mobile](screenshots/overview-mobile.png) |
| Equipment | [Desktop](screenshots/equipment-desktop.png) | [Mobile](screenshots/equipment-mobile.png) |
| Students | [Desktop](screenshots/students-desktop.png) | [Mobile](screenshots/students-mobile.png) |
| Loans/overdue/history | [Desktop](screenshots/loans-desktop.png) | [Mobile](screenshots/loans-mobile.png) |
| Sign-in | [Desktop](screenshots/signin-desktop.png) | [Mobile](screenshots/signin-mobile.png) |
| Borrow review | [Desktop](screenshots/borrow-review-desktop.png) | [Mobile](screenshots/borrow-review-mobile.png) |

States: [loading](screenshots/state-loading.png), [empty](screenshots/state-empty.png), [error/retry](screenshots/state-error.png), [success](screenshots/state-success.png). The corresponding `state-*-mobile.png` files cover narrow layouts. Screenshots are rendered from the actual local specimen, not generated images or evidence of live data.

## Visual system and reusable behavior

Use the [tokens](design-tokens.json): warm light surfaces, ink text, teal primary actions and amber overdue context, restrained depth and roomy typography. The identity is a campus equipment desk, not a generic analytics product. Keep the actual task visible: find an item, select a borrower, review a loan and record a return. Local project-authored SVGs represent categories; no remote font/icon/photo service or fictional stock image is required. Status always has text and an icon. Do not add decorative trend charts without a trustworthy data source.

| Pattern | Contract for implementation |
| --- | --- |
| Buttons/links | One clear primary action; secondary recovery without losing drafts; at least 44px target. Use anchors for navigation and buttons for actions. Disabled actions need a visible reason. |
| Fields | Visible label, helper/error association and 16px input text; task labels at least 14px. Preserve raw length limits before normalization. Credentials keep exact characters. |
| Status badges | Available/on-loan/overdue/returned: text plus icon and color. Overdue is active past-due only; no warning for due today or returned. |
| Tables/cards | Desktop table for borrowers/history; narrow borrower rows become readable cards. Equipment cards show category/identity, current availability and real actions. Avoid dense ID-first tables. |
| Dialogs | Accessible name, modal background, initial heading focus, Tab/Shift+Tab cycle, Escape, focus return to opener or the current heading if opener no longer exists. Native dialog behavior is supplemented by observed focus-cycle handling. |
| Errors/notifications | Inline errors plus focusable summary; polite success status. Preserve a draft and provide recovery. Success text does not replace persisted-state verification. |
| Navigation | Desktop sidebar; bottom navigation on mobile/tablet with reserved scroll space. Current route announced; route change focuses heading. Never cover a focused control with the bottom bar. |

At 1440px use sidebar and a roomy two-column overview; equipment uses three columns. At 768px use bottom navigation, two equipment columns and adaptive filters. At 360px use one-column cards, stacked filters/forms and mobile borrower rows. Text must reflow at browser zoom and long labels. No horizontal page scrolling; a genuinely wide data table may use a labeled scroll container, not clip essential controls.

Motion is feedback, not loading theatre: 160–180ms transform/opacity for hover/entry/dialog confirmation, with no forced wait, parallax, autoplay or perpetual decoration. Honor reduced motion: remove nonessential transform/animation/shimmer and retain clear static state. The target is WCAG 2.2 AA; color math and focused prototype checks are not a compliance certification. [Reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion), [focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).

## Staff journeys and recovery

1. **Access:** enter staff credentials, validate one protected read, then open the saved safe internal route. Wrong/rejected access stays on sign-in. Sign-out clears tab credentials/private data and replaces the route. No student sign-up/account screens.
2. **Find equipment:** search the loaded inventory, filter category/available, inspect a named item and its history. Searching this collection is explicitly local; no fake server pagination/global count. Add or edit details with accepted lengths/normalization.
3. **Select borrower:** bounded name/email server search (ELS-54), pick a visible name/email, or register a student then resume the draft. No manual numeric-ID entry.
4. **Borrow:** details → review → one submit. Due must follow borrowing. A competing borrow 409 refreshes availability and offers a new item, preserving borrower/dates; it does not replay the request or pretend the item was reserved.
5. **Return:** inspect named item/borrower and dates, choose return date >= borrowing, submit once. Refresh availability/history/overview. Already-returned conflict retains the authoritative original date; history remains immutable.
6. **Follow-up:** overdue tab uses the Beirut calendar boundary; history has combined equipment/borrower filters. Use readable cached/batched labels. Partial lookup errors retain truthful dates/status instead of inventing a person's name.
7. **Delete unused equipment:** confirm identity before deletion. Any active or returned history disables deletion with an explanation; a server conflict after a race remains authoritative. No student/loan delete is introduced.
8. **Slow/lost network:** disclose pending state without blocking other sections. Bounded read retry, draft retention and explicit unknown-write-outcome recovery. Empty/no-match is a useful state, not an error. Full recovery/ID/date details are in the [data contract](api-and-component-contract.md).

## Architecture and data decisions

[ADR 004](../decisions/004-frontend-delivery-and-browser-access.md) chooses same-origin static React delivery and proposes reviewed ephemeral Basic credentials with required Origin/Fetch Metadata hardening. No current backend browser-security implementation is claimed. [API/component contract](api-and-component-contract.md) records the ELS-54 bounded student search/batch lookup backend additions, unchanged legacy DTOs, lossless positive IDs, date-only transport, query/error/cache rules and screen ownership. The canonical OpenAPI now documents the implemented student routes; browser integration and security hardening remain separate work.

## Required implementation sequence and budgets

1. Merge accepted ELS-53 design/contracts. Komayl implements ELS-54 while Chalhoub implements ELS-55; Mostafa prepares acceptance scenarios against this blueprint. Each member keeps one active implementation card.
2. Complete Chalhoub's ELS-56 client/security integration. Then Chreif implements ELS-60 overview, Komayl ELS-57 equipment then ELS-61 history, Mostafa ELS-58 students then ELS-59 lending, and Chalhoub ELS-63 packaging. Screens use the shared client/components rather than diverging styles or fetch logic.
3. Integrate ELS-62 motion/accessibility, ELS-64 real-browser/SQL acceptance and ELS-65 documentation/demo/review. The 63 points are ordered planned scope, not proof of two-day capacity. Preserve required submission work in ELS-66; split scope transparently if evidence shows the plan cannot fit.

Required: real access/data, correct workflows, clear states, responsive layout, keyboard/focus/contrast, reduced motion, tests and clean same-origin delivery. Stretch after these pass: dark theme, richer licensed imagery and additional decorative detail. No stretch feature blocks the required workflow.

Proposed review budgets for ELS-55/63/64: initial JS <=250 KiB gzip; <=1 MiB per list response under a declared profile of 250 equipment, 500 loans and 2000 students; bounded student pages <=50 and reference batches <=50. Render equipment in local pages of at most 12 and history at most 20 rows. If a complete source snapshot exceeds the profile/payload cap, show unavailable/incomplete data honestly and propose server pagination; never silently truncate global totals. Payload size must be bounded while reading, not only after unrestricted `response.text()` allocation.

For the integrated production package, propose median of three cold-load runs at 360x800 with 4x CPU slowdown, 150ms RTT, 1.6 Mbps down/750 Kbps up: Lighthouse Performance >=90, Accessibility >=95, CLS <=0.1 and useful content <=2.5s. Record exact browser/hardware/tool versions; these are proposed test budgets, not measured scores or a WCAG certificate. ELS-64 also verifies Chromium/Firefox, real keyboard workflows, authentication/no-secret/no-write rejections, lossless ID wire cases and independent SQL before/after mutations. This specimen does not substitute for those tests.

## Acceptance and verification boundary

The [implementation acceptance matrix](acceptance-matrix.md) defines WEB01–WEB16 for the integrated application; these future checks are separate from observed prototype results.

All six ELS-53 criteria map to the journeys, prototype/screenshots, tokens/component table, responsive/focus rules, ADR/API contract and ranked/budgeted sequence above. [Evidence](../../reports/sprint-5/els-53-blueprint-evidence.md) records actual preview checks and limitations. Komayl reviews the concrete design and contract; the lead's acceptance is recorded when it occurs, not prefilled here. ELS-54/55 may inspect this work while awaiting merge, but production implementation should follow its accepted contract.
