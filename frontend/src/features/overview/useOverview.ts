import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { apiGet, ApiFailure } from '../../shared/api/client';
import { equipmentList, loanList, studentLookup, type Equipment, type Loan, type Student } from '../../shared/api/contracts';
import { cache } from '../../shared/api/cache';
import { auth } from '../../shared/api/auth';
import { borrowerIds, recentLoans, followUpLoans, untilNextBeirutDay } from './model';

export type Remote<T> = { status: 'loading' | 'ready' | 'error'; data?: T; updated?: number; refreshing: boolean; message?: string };
const initial = <T,>(): Remote<T> => ({ status: 'loading', refreshing: false });
function errorMessage(error: unknown) { return error instanceof ApiFailure ? error.detail.message : 'This information could not be loaded. Try refreshing.'; }
export function useOverview() {
  const scope = useId();
  const [cycle, setCycle] = useState(0);
  const [equipment, setEquipment] = useState<Remote<Equipment[]>>(initial);
  const [loans, setLoans] = useState<Remote<Loan[]>>(initial);
  const [overdue, setOverdue] = useState<Remote<Loan[]>>(initial);
  const [borrowers, setBorrowers] = useState<Remote<Student[]>>(initial);
  const refresh = useCallback(() => setCycle(value => value + 1), []);
  useEffect(() => {
    const focus = () => { if (document.visibilityState !== 'hidden') refresh(); };
    const interval = window.setInterval(focus, 30_000);
    window.addEventListener('focus', focus); document.addEventListener('visibilitychange', focus);
    const unsubscribe = cache.subscribeInvalidation(refresh);
    let midnight: number;
    const schedule = () => { midnight = window.setTimeout(() => { refresh(); schedule(); }, untilNextBeirutDay() + 10); };
    schedule();
    return () => { unsubscribe(); window.clearInterval(interval); window.clearTimeout(midnight); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus); };
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    async function load<T>(path: string, validate: (value: unknown) => T, set: React.Dispatch<React.SetStateAction<Remote<T>>>, name: string) {
      set(previous => previous.data === undefined ? initial() : { ...previous, refreshing: true, message: undefined });
      try {
        const data = await apiGet(path, validate, { signal: controller.signal, queryKey: `overview:${scope}:${name}` });
        if (!controller.signal.aborted) set({ status: 'ready', data, updated: Date.now(), refreshing: false });
      } catch (error) {
        if (controller.signal.aborted || !auth.signedIn()) return;
        if ((error as Error).name === 'AbortError') { refresh(); return; }
        set({ status: 'error', refreshing: false, message: errorMessage(error) });
      }
    }
    void load('/api/equipment', equipmentList, setEquipment, 'equipment');
    void load('/api/loans', loanList, setLoans, 'loans');
    void load('/api/loans/overdue', loanList, setOverdue, 'overdue');
    return () => controller.abort();
  }, [cycle, scope, refresh]);
  const recent = useMemo(() => recentLoans(loans.data ?? []), [loans.data]);
  const followUp = useMemo(() => followUpLoans(overdue.data ?? []), [overdue.data]);
  const ids = useMemo(() => borrowerIds([...recent, ...followUp]).join(','), [recent, followUp]);
  useEffect(() => {
    const controller = new AbortController();
    if (!ids) { setBorrowers({ status: 'ready', data: [], refreshing: false }); return; }
    setBorrowers(initial());
    void apiGet(`/api/students/lookup?ids=${ids}`, studentLookup, { signal: controller.signal, queryKey: `overview:${scope}:borrowers` })
      .then(result => { if (!controller.signal.aborted) setBorrowers({ status: 'ready', data: result.items, refreshing: false }); })
      .catch(error => { if (!controller.signal.aborted && auth.signedIn()) setBorrowers({ status: 'error', refreshing: false, message: errorMessage(error) }); });
    return () => controller.abort();
  }, [ids, cycle, scope]);
  return { equipment, loans, overdue, borrowers, recent, followUp, refresh };
}
