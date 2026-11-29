import { calendarDate } from '../../shared/api/dates';
import { id } from '../../shared/api/ids';
import type { Loan, Equipment } from '../../shared/api/contracts';

export function dateIssue(borrowing: string, due: string) {
  try { calendarDate(borrowing); calendarDate(due); } catch { return 'Enter valid calendar dates.'; }
  return due <= borrowing ? 'Due date must be after borrowing date.' : undefined;
}
export function returnIssue(borrowing: string, returned: string) {
  try { calendarDate(returned); } catch { return 'Enter a valid return date.'; }
  return returned < borrowing ? 'Return date must not precede borrowing date.' : undefined;
}
export function historyPath(studentId: string, equipmentId: string) {
  const query = new URLSearchParams();
  if (studentId) query.set('studentId', id(studentId));
  if (equipmentId) query.set('equipmentId', id(equipmentId));
  return '/api/loans' + (query.size ? `?${query}` : '');
}
export function visibleLoans(items: readonly Loan[], state: string, overdue: ReadonlySet<string>, query: string,
    equipment: readonly Equipment[], sort: string) {
  const names = new Map(equipment.map(item => [item.id, `${item.name} ${item.inventoryCode}`]));
  const term = query.trim().toLocaleLowerCase('en');
  return items.filter(item => (state === 'active' ? item.returnDate === null : state === 'returned' ? item.returnDate !== null :
    state === 'overdue' ? overdue.has(item.id) : true) && (!term ||
      `${names.get(item.equipmentId) ?? ''} ${item.borrowingDate} ${item.dueDate} ${item.returnDate ?? ''}`.toLocaleLowerCase('en').includes(term)))
    .sort((a, b) => (sort === 'due' ? a.dueDate.localeCompare(b.dueDate) : 0) ||
      (BigInt(a.id) > BigInt(b.id) ? -1 : BigInt(a.id) < BigInt(b.id) ? 1 : 0));
}
