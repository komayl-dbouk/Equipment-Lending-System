import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { apiGet, ApiFailure } from '../../shared/api/client';
import { auth } from '../../shared/api/auth';
import { cache } from '../../shared/api/cache';
import { equipmentList, loanList, studentLookup, type Equipment, type Loan, type Student } from '../../shared/api/contracts';
import { untilNextBeirutDay } from '../overview/model';
import { historyPath, visibleLoans } from './model';

type Remote<T> = { data?: T; error?: string; loading: boolean };
const empty = <T,>(): Remote<T> => ({ loading: true });
export function useLoanDesk(studentId: string, equipmentId: string, state: string, query: string, sort: string, page: number) {
  const instance = useId(), [epoch, setEpoch] = useState(0);
  const [loans, setLoans] = useState<Remote<Loan[]>>(empty), [equipment, setEquipment] = useState<Remote<Equipment[]>>(empty);
  const [overdue, setOverdue] = useState<Remote<Loan[]>>(empty), [borrowers, setBorrowers] = useState<Remote<Student[]>>(empty);
  const refresh = useCallback(() => setEpoch(value => value + 1), []);
  let path = '', issue = '';
  try { path = historyPath(studentId, equipmentId); } catch { issue = 'This history link has an invalid reference. Clear the filters to continue.'; }
  useEffect(() => {
    const update = () => { if (document.visibilityState !== 'hidden') refresh(); };
    const unsubscribe = cache.subscribeInvalidation(refresh), interval = window.setInterval(update, 30_000);
    window.addEventListener('focus', update); document.addEventListener('visibilitychange', update);
    let midnight: number;
    const schedule = () => { midnight = window.setTimeout(() => { refresh(); schedule(); }, untilNextBeirutDay() + 10); }; schedule();
    return () => { unsubscribe(); window.clearInterval(interval); window.clearTimeout(midnight); window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update); };
  }, [refresh]);
  useEffect(() => {
    const controller = new AbortController();
    async function load<T>(url: string, validate: (value: unknown) => T, set: React.Dispatch<React.SetStateAction<Remote<T>>>, key: string) {
      set(empty());
      try {
        const data = await apiGet(url, validate, { signal: controller.signal, queryKey: `loan-desk:${instance}:${key}` });
        if (!controller.signal.aborted) set({ data, loading: false });
      } catch (error) {
        if (controller.signal.aborted || !auth.signedIn()) return;
        if ((error as Error).name === 'AbortError') { refresh(); return; }
        set({ error: error instanceof ApiFailure ? error.detail.message : 'This information could not be loaded.', loading: false });
      }
    }
    if (!issue) void load(path, loanList, setLoans, 'history'); else setLoans({ error: issue, loading: false });
    void load('/api/equipment', equipmentList, setEquipment, 'equipment');
    void load('/api/loans/overdue', loanList, setOverdue, 'overdue');
    return () => controller.abort();
  }, [path, issue, epoch, instance, refresh]);
  const overdueIds = useMemo(() => new Set(overdue.data?.map(item => item.id)), [overdue.data]);
  const filtered = useMemo(() => visibleLoans(loans.data ?? [], state, overdueIds, query, equipment.data ?? [], sort), [loans.data, state, overdueIds, query, equipment.data, sort]);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 20) - 1));
  const visible = filtered.slice(currentPage * 20, (currentPage + 1) * 20);
  const ids = [...new Set(visible.map(item => item.studentId))].sort().join(',');
  useEffect(() => {
    const controller = new AbortController(); setBorrowers(empty());
    if (!ids) { setBorrowers({ data: [], loading: false }); return; }
    void apiGet(`/api/students/lookup?ids=${ids}`, studentLookup, { signal: controller.signal, queryKey: `loan-desk:${instance}:labels` })
      .then(value => { if (!controller.signal.aborted) setBorrowers({ data: value.items, loading: false }); })
      .catch(error => { if (!controller.signal.aborted && auth.signedIn()) setBorrowers({ error: error instanceof ApiFailure ? error.detail.message : 'Borrower details unavailable.', loading: false }); });
    return () => controller.abort();
  }, [ids, epoch, instance]);
  return { loans, equipment, overdue, overdueIds, borrowers, filtered, visible, currentPage, issue, refresh };
}
