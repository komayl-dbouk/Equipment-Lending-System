/** Small shared cache seam. Feature cards own their values; ELS-56 owns invalidation vocabulary. */
const values = new Map<string, unknown>();
export const cache = {
  get<T>(key: string): T | undefined { return values.get(key) as T | undefined; },
  set<T>(key: string, value: T) { values.set(key, value); },
  clear() { values.clear(); },
  invalidate(prefixes: readonly string[]) { for (const key of values.keys()) if (prefixes.some(prefix => key.startsWith(prefix))) values.delete(key); },
  afterStudentChange() { this.invalidate(['students:', 'student:', 'overview:']); },
  afterEquipmentChange() { this.invalidate(['equipment:', 'overview:']); },
  afterLoanChange() { this.invalidate(['equipment:', 'loans:', 'overdue:', 'overview:', 'student:']); }
};
