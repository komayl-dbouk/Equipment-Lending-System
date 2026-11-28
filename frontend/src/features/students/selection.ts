import { auth } from '../../shared/api/auth';
import type { Student } from '../../shared/api/contracts';

let selected: Student | null = null;
let generation = auth.generation();
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
export const borrowerSelection = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  snapshot: () => auth.signedIn() && generation === auth.generation() ? selected : null,
  select(student: Student) {
    if (!auth.signedIn()) return;
    generation = auth.generation(); selected = student; notify();
  },
  clear() { selected = null; generation = auth.generation(); notify(); }
};
auth.subscribe(() => {
  if (!auth.signedIn() || generation !== auth.generation()) borrowerSelection.clear();
});
