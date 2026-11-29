import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { apiGet } from '../../shared/api/client';
import { student, studentPage, type Student } from '../../shared/api/contracts';
import { auth } from '../../shared/api/auth';
import { cache } from '../../shared/api/cache';
import type { Id } from '../../shared/api/ids';

export type StudentPage = ReturnType<typeof studentPage>;
export const studentKey = (id: Id) => `student:${id}`;
export function searchIssue(raw: string): string | undefined {
  if (raw.length > 254) return 'Use at most 254 characters, including spaces.';
  if (raw.trim().length === 1) return 'Enter at least two characters to search, or clear to browse.';
}
export const directoryKey = (query: string, page: number, size: number) =>
  `students:directory:${encodeURIComponent(query.trim())}:${page}:${size}`;
export function directoryPath(query: string, page: number, size: number) {
  if (searchIssue(query) || !Number.isInteger(page) || page < 0 || page > 10000 ||
      !Number.isInteger(size) || size < 1 || size > 50) throw new Error('Invalid directory query');
  return `/api/students?${new URLSearchParams({ q: query.trim(), page: String(page), size: String(size) })}`;
}
export function readStudent(id: Id, signal?: AbortSignal, queryKey?: string): Promise<Student> {
  return apiGet(`/api/students/${id}`, student, { signal, queryKey, cacheKey: studentKey(id) });
}
export function countLabel(raw: string): string { return BigInt(raw).toLocaleString(); }

type ReadState = { context: string; status: 'loading' | 'ready' | 'error'; data?: StudentPage; error?: unknown };
export function useDirectory(query: string, page: number, size: number) {
  const instance = useId(), serial = useRef(0);
  const [epoch, setEpoch] = useState(0);
  const [state, setState] = useState<ReadState>({ context: '', status: 'loading' });
  const context = `${query}\u0000${page}\u0000${size}\u0000${epoch}`;
  const issue = searchIssue(query);
  const refresh = useCallback(() => setEpoch(value => value + 1), []);
  useEffect(() => {
    const ticket = ++serial.current, generation = auth.generation(), controller = new AbortController();
    if (issue) return () => controller.abort();
    setState({ context, status: 'loading' });
    const key = directoryKey(query, page, size);
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiGet(directoryPath(query, page, size), studentPage,
          { signal: controller.signal, queryKey: `students:search:${instance}`, cacheKey: key });
        if (!controller.signal.aborted && ticket === serial.current && generation === auth.generation() && auth.signedIn())
          setState({ context, status: 'ready', data });
      } catch (error) {
        if (controller.signal.aborted || ticket !== serial.current || generation !== auth.generation()) return;
        if (error instanceof DOMException && error.name === 'AbortError') { refresh(); return; }
        setState({ context, status: 'error', error });
      }
    }, 200);
    const onFocus = () => { if (cache.get(key) === undefined) refresh(); };
    window.addEventListener('focus', onFocus);
    return () => { window.clearTimeout(timer); controller.abort(); window.removeEventListener('focus', onFocus); };
  }, [query, page, size, epoch, issue, instance, context, refresh]);
  return { issue, state: state.context === context ? state : { context, status: 'loading' as const }, refresh };
}
