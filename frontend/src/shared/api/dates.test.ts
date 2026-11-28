import { expect, test } from 'vitest';
import { calendarDate } from './dates';
test('keeps strict calendar dates as date-only strings', () => { expect(calendarDate('2028-02-29')).toBe('2028-02-29'); expect(() => calendarDate('2027-02-29')).toThrow(); expect(() => calendarDate('2027-2-01')).toThrow(); });
