# Staff web guide

Open the same-origin application `/signin` using the private staff credential. The credential remains in the signed-in tab. Reload/new tabs require sign-in; Sign out removes private access and selection. Use the exact configured browser origin. The current Docker/PowerShell commands and separate frontend/backend architecture are in [the deployment guide](../deployment/separate-containers.md).

## Daily lending

1. Find a person in Students using a name/email search; register or edit as needed. Select borrower keeps a tab-local handoff to Loans.
2. Open Loans or Borrow equipment from Overview. Search/select a borrower and an available item; enter borrowing and due dates. Review refreshes references/availability, then Confirm borrowing records the handover. A review is not a reservation.
3. If another staff member borrows first, keep the draft and choose another available item. Due date must be later than borrowing date. Dates stay calendar dates; future borrowing/return dates are allowed.
4. Use Record return beside an active record. Verify item, borrower and borrowing/due dates, choose a return date on/after borrowing and confirm. An existing return date cannot be overwritten. Returned history remains; confirmed return makes the item available for another loan.
5. A network failure can leave an outcome unconfirmed. Verify committed history/return before any explicit new attempt. The app never automatically replays a write or offers a fake undo. Closing keeps the draft; uncertain drafts cannot be discarded until checked.

## Finding records

All history, Active loans, Overdue and Returned are status views. Equipment and selected-borrower references are combined on the server. Item/code/date search, sort and 20-record pages use the complete accepted response. Names are resolved in one bounded lookup per page. Unknown valid references yield no matches. Unavailable reference labels/errors are explicit; a failed read is not a zero total.

Overview counts are independent snapshots with refresh times, not one atomic snapshot. Refresh manually or let visible focus/polling, changes and the Beirut day boundary refresh. The server owns overdue state: due-today and returned loans are excluded. Matching history, Open equipment and Open borrower preserve useful context.

## Keyboard and recovery

Use Tab/Shift+Tab to reach controls and Enter/Space to activate them. Dialogs contain focus; Escape closes when no write is pending and returns focus to the opener. Draft actions remain reachable. Validation errors name the fields; completed writes announce status. Reduced-motion preferences disable nonessential animation. At small widths navigation stays at the bottom with focus scroll margins; dialogs scroll within the viewport.

Equipment deletion is permanent and requires an identity/history check. Active or returned history protects the item. There is no student or loan deletion. Keep private credentials out of shared screenshots/URLs. Remote use requires separately verified HTTPS; local Basic encoding is not encryption.
