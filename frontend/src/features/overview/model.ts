import type { Equipment, Loan } from '../../shared/api/contracts';
import { beirutToday } from '../../shared/api/dates';

export const VISIBLE_LOANS = 5;
export function availableCount(items: readonly Equipment[]) { return items.filter(item => item.available).length; }
export function activeCount(items: readonly Loan[]) { return items.filter(item => item.returnDate === null).length; }
export function recentLoans(items: readonly Loan[]) {
  return [...items].sort((a, b) => BigInt(a.id) > BigInt(b.id) ? -1 : BigInt(a.id) < BigInt(b.id) ? 1 : 0).slice(0, VISIBLE_LOANS);
}
export function followUpLoans(items: readonly Loan[]) {
  return [...items].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0)).slice(0, VISIBLE_LOANS);
}
export function borrowerIds(items: readonly Loan[]) {
  return [...new Set(items.map(item => item.studentId))].sort((a, b) => BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0);
}
export function dateLabel(value: string) {
  const [year, month, day] = value.split('-');
  return `${Number(day)} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(month)-1]} ${year}`;
}
export function untilNextBeirutDay(now = new Date()) {
  const start = now.getTime(), today = beirutToday(now);
  let low = start, high = start + 36 * 60 * 60 * 1000;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (beirutToday(new Date(middle)) === today) low = middle; else high = middle;
  }
  return high - start;
}
