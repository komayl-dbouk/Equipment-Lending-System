import { expect, test } from 'vitest';
import { availableCount, activeCount, recentLoans, followUpLoans, borrowerIds, dateLabel, untilNextBeirutDay } from './model';
import { id } from '../../shared/api/ids';
import { calendarDate } from '../../shared/api/dates';
import type { Loan } from '../../shared/api/contracts';
const loan = (key: string, due = '2030-06-15', returned: string | null = null): Loan => ({ id: id(key), studentId: id('9223372036854775807'), equipmentId: id('9007199254740993'), borrowingDate: calendarDate('2030-06-01'), dueDate: calendarDate(due), returnDate: returned ? calendarDate(returned) : null });
test('summaries count all complete records and keep returned loans out of active totals', () => {
  expect(activeCount([loan('1'), loan('2', '2030-06-15', '2030-06-16')])).toBe(1);
  expect(availableCount([true, false, true].map((available, index) => ({ id: id(String(index + 1)), inventoryCode: 'TEST', name: 'Synthetic', category: 'Media', description: null, available })))).toBe(2);
});
test('recent records use exact numeric ID order, not historical borrowing dates', () => {
  const items = [loan('9007199254740993'), loan('9007199254740992'), loan('11'), loan('9'), loan('10'), loan('9223372036854775807')];
  expect(recentLoans(items).map(item => item.id)).toEqual(['9223372036854775807','9007199254740993','9007199254740992','11','10']);
  expect(items[0].id).toBe('9007199254740993');
});
test('follow-up uses due date then exact ID and borrower references are deduplicated', () => {
  const items = [loan('2', '2030-06-15'), loan('1', '2030-06-15'), loan('3', '2030-06-14')];
  expect(followUpLoans(items).map(item => item.id)).toEqual(['3','1','2']);
  expect(borrowerIds(items)).toEqual(['9223372036854775807']);
});
test('calendar display does not convert an early year or shift the day', () => { expect(dateLabel('0099-01-01')).toBe('1 Jan 0099'); });
test.each(['2030-01-15T21:59:59Z', '2030-06-15T20:59:59Z'])('refresh is scheduled at Beirut midnight from %s', value => { expect(untilNextBeirutDay(new Date(value))).toBe(1000); });
