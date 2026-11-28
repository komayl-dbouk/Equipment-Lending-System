export type Id = string & { readonly __id: unique symbol };
const MAX = 9223372036854775807n;
export function id(value: string): Id {
  if (!/^[1-9]\d*$/.test(value)) throw new Error('Invalid identifier');
  if (BigInt(value) > MAX) throw new Error('Identifier outside signed 64-bit range');
  return value as Id;
}
export function idToken(value: Id): LosslessNumber { return new LosslessNumber(id(value)); }
export function wireId(value: unknown): Id {
  if (!isLosslessNumber(value)) throw new Error('Expected an integer ID token');
  return id(value.value);
}
import { isLosslessNumber, LosslessNumber } from 'lossless-json';
