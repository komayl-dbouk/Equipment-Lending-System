import { expect, test } from 'vitest';
import { calendarDate, beirutToday } from './dates';
test.each(['0001-01-01','0099-01-01','2000-02-29','2028-02-29','9999-12-31'])('keeps calendar date %s unchanged', value => { expect(calendarDate(value)).toBe(value); });
test.each(['2027-02-29','1900-02-29','2027-2-01','2027-04-31','+2027-01-01'])('rejects invalid date %s', value => { expect(() => calendarDate(value)).toThrow(); });
test('uses Beirut day at a UTC boundary without shifting transported dates', () => {
  expect(beirutToday(new Date('2030-06-15T22:30:00Z'))).toBe('2030-06-16');
  expect(calendarDate('2030-06-15')).toBe('2030-06-15');
});
