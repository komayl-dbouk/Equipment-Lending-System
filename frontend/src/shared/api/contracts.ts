import { isLosslessNumber } from 'lossless-json';
import { type Id, wireId } from './ids';
import { calendarDate, type CalendarDate } from './dates';
function row(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a record');
  return value as Record<string, unknown>;
}
function text(value: unknown): string { if (typeof value !== 'string') throw new Error('Expected text'); return value; }
function count(value: unknown): string {
  if (!isLosslessNumber(value) || !/^(0|[1-9]\d*)$/.test(value.value)) throw new Error('Expected a count');
  return value.value;
}
function bounded(value: unknown, min: number, max: number): number {
  const raw = count(value), result = Number(raw);
  if (!Number.isSafeInteger(result) || result < min || result > max) throw new Error('Invalid page metadata');
  return result;
}
export type Student = Readonly<{ id: Id; name: string; email: string }>;
export function student(value: unknown): Student { const item = row(value); return { id: wireId(item.id), name: text(item.name), email: text(item.email) }; }
export function studentPage(value: unknown) {
  const item = row(value);
  if (!Array.isArray(item.items) || item.items.length > 50) throw new Error('Expected a bounded page');
  return { items: item.items.map(student), page: bounded(item.page, 0, 10000), size: bounded(item.size, 1, 50), totalElements: count(item.totalElements), totalPages: count(item.totalPages) };
}
export function studentLookup(value: unknown) {
  const item = row(value);
  if (!Array.isArray(item.items) || !Array.isArray(item.missingIds) || item.items.length + item.missingIds.length > 50) throw new Error('Expected a bounded lookup');
  return { items: item.items.map(student), missingIds: item.missingIds.map(wireId) };
}
export type Equipment = Readonly<{ id: Id; inventoryCode: string; name: string; category: string; description: string | null; available: boolean }>;
export function equipment(value: unknown): Equipment {
  const item = row(value);
  if (typeof item.available !== 'boolean') throw new Error('Expected availability');
  return { id: wireId(item.id), inventoryCode: text(item.inventoryCode), name: text(item.name), category: text(item.category), description: item.description === null ? null : text(item.description), available: item.available };
}
export function equipmentList(value: unknown): Equipment[] { if (!Array.isArray(value)) throw new Error('Expected equipment list'); return value.map(equipment); }
export type Loan = Readonly<{ id: Id; studentId: Id; equipmentId: Id; borrowingDate: CalendarDate; dueDate: CalendarDate; returnDate: CalendarDate | null }>;
export function loan(value: unknown): Loan {
  const item = row(value);
  return { id: wireId(item.id), studentId: wireId(item.studentId), equipmentId: wireId(item.equipmentId), borrowingDate: calendarDate(text(item.borrowingDate)), dueDate: calendarDate(text(item.dueDate)), returnDate: item.returnDate === null ? null : calendarDate(text(item.returnDate)) };
}
export function loanList(value: unknown): Loan[] { if (!Array.isArray(value)) throw new Error('Expected loan list'); return value.map(loan); }
export function noContent(value: unknown): void { if (value !== null) throw new Error('Expected no response body'); }
