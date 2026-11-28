const values = new Map<string, { value: unknown; expires: number }>();
let revision = 0;
export const cache = {
  revision: () => revision,
  get<T>(key: string): T | undefined {
    const entry = values.get(key);
    if (!entry || entry.expires <= Date.now()) { values.delete(key); return undefined; }
    return entry.value as T;
  },
  set<T>(key: string, value: T) { values.set(key, { value, expires: Date.now() + 30_000 }); },
  clear() { revision++; values.clear(); },
  invalidate(prefixes: readonly string[]) {
    revision++;
    for (const key of values.keys()) if (prefixes.some(prefix => key.startsWith(prefix))) values.delete(key);
  },
  afterStudentChange() { this.invalidate(['students:', 'student:', 'loans:', 'overdue:', 'overview:']); },
  afterEquipmentChange() { this.invalidate(['equipment:', 'loans:', 'overdue:', 'overview:']); },
  afterLoanChange() { this.invalidate(['equipment:', 'loans:', 'overdue:', 'overview:', 'student:', 'students:']); }
};
