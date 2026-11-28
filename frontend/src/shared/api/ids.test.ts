import { expect, test } from 'vitest';
import { id } from './ids';

test('preserves accepted signed 64-bit identifier text exactly', () => {
  for (const value of ['1', '9007199254740991', '9007199254740992', '9007199254740993', '9223372036854775807']) expect(id(value)).toBe(value);
});
test('rejects non-canonical or out-of-range identifiers', () => {
  for (const value of ['0', '-1', '01', '1.0', '9223372036854775808']) expect(() => id(value)).toThrow();
});
