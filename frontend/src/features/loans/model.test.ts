import { expect, test } from 'vitest';
import { id } from '../../shared/api/ids';
import { calendarDate } from '../../shared/api/dates';
import type { Loan } from '../../shared/api/contracts';
import { dateIssue, returnIssue, historyPath, visibleLoans } from './model';
const item = { id: id('9007199254740993'), inventoryCode: 'CAM-1', name: 'Camera', category: 'Media', description: null, available: false };
const original: Loan = { id: id('9007199254740993'), studentId: id('9223372036854775807'), equipmentId: item.id, borrowingDate: calendarDate('2030-06-01'), dueDate: calendarDate('2030-06-02'), returnDate: null };
test('dates preserve calendar rules and allow future/equal return dates', () => {
  expect(dateIssue('2090-01-01', '2090-01-02')).toBeUndefined();
  expect(dateIssue('2090-01-01', '2090-01-01')).toContain('after');
  expect(dateIssue('2030-02-30', '2030-03-01')).toContain('valid');
  expect(returnIssue('2090-01-01', '2090-01-01')).toBeUndefined();
  expect(returnIssue('2030-06-01', '2030-05-31')).toContain('precede');
});
test('server reference filters remain exact and combined, with strict invalid references', () => {
  expect(historyPath(original.studentId, original.equipmentId)).toBe('/api/loans?studentId=9223372036854775807&equipmentId=9007199254740993');
  expect(() => historyPath('01', '')).toThrow(); expect(() => historyPath('9223372036854775808', '')).toThrow();
});
test('status and local search use full input, authoritative overdue membership and exact record ordering', () => {
  const latest = { ...original, id: id('9007199254740994'), borrowingDate: calendarDate('2020-01-01') };
  const returned = { ...original, id: id('3'), returnDate: calendarDate('2030-06-03') };
  const rows = [original, latest, returned];
  expect(visibleLoans(rows, 'all', new Set(), 'CAM', [item], 'latest').map(x => x.id)).toEqual([latest.id, original.id, returned.id]);
  expect(visibleLoans(rows, 'active', new Set(), '', [item], 'latest')).toHaveLength(2);
  expect(visibleLoans(rows, 'returned', new Set(), '', [item], 'latest')).toEqual([returned]);
  expect(visibleLoans(rows, 'overdue', new Set([original.id]), '', [item], 'latest')).toEqual([original]);
  expect(rows[0]).toBe(original);
});
