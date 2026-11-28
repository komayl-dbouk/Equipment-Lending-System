export type Id = string & { readonly __id: unique symbol };
const MAX = 9223372036854775807n;
export function id(value: string): Id {
  if (!/^[1-9]\d*$/.test(value)) throw new Error('Invalid identifier');
  if (BigInt(value) > MAX) throw new Error('Identifier outside signed 64-bit range');
  return value as Id;
}
export function idToken(value: Id): bigint { return BigInt(value); }
