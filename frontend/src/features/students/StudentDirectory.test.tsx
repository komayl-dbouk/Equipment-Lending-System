import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useSyncExternalStore } from 'react';
import StudentDirectory from './StudentDirectory';
import { searchIssue, directoryPath, countLabel } from './queries';
import { validateDraft } from './StudentEditor';
import { borrowerSelection } from './selection';
import { auth } from '../../shared/api/auth';
import { cache } from '../../shared/api/cache';
import { id } from '../../shared/api/ids';

const first = '{"id":9007199254740993,"name":"Alpha Student","email":"alpha@example.test"}';
const maximum = '{"id":9223372036854775807,"name":"Latest Student","email":"latest@example.test"}';
const page = (items = '', total = '0', pageNumber = 0, size = 20, pages = total === '0' ? '0' : '1') =>
  `{"items":[${items}],"page":${pageNumber},"size":${size},"totalElements":${total},"totalPages":${pages}}`;
const response = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
function error(code: string, status: number, fields = '{}') {
  return response(`{"timestamp":"2030-06-15T09:00:00Z","status":${status},"code":"${code}","message":"private SQL value","path":"/api/students","fieldErrors":${fields}}`, status);
}
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(yes => { resolve = yes; }); return { promise, resolve }; }
function privatePage() {
  function Gate() { const signedIn = useSyncExternalStore(auth.subscribe, auth.signedIn); return signedIn ? <StudentDirectory /> : <p>Signed out</p>; }
  return render(<Gate />);
}
beforeEach(() => { const ticket = auth.begin('synthetic-staff', 'synthetic-secret'); auth.confirm(ticket); });
afterEach(() => { act(() => auth.clear()); vi.unstubAllGlobals(); vi.useRealTimers(); });

test('query bounds, literal text, exact large totals and raw draft limits', () => {
  expect(searchIssue(' x ')).toMatch(/two characters/);
  expect(searchIssue(' '.repeat(254))).toBeUndefined();
  expect(searchIssue(' '.repeat(255))).toMatch(/254/);
  expect(directoryPath('  50%_  ', 10000, 50)).toBe('/api/students?q=50%25_&page=10000&size=50');
  expect(() => directoryPath('', 10001, 20)).toThrow();
  expect(() => directoryPath('', 0, 51)).toThrow();
  expect(countLabel('9223372036854775807').replace(/\D/g, '')).toBe('9223372036854775807');
  expect(validateDraft(' '.repeat(121), 'x'.repeat(255))).toEqual({ name: 'Enter the student’s name.', email: 'Use at most 254 characters, including spaces.' });
  expect(validateDraft('Name'.padEnd(121), ' one@example.test ')).toHaveProperty('name');
});

test('debounces 200 ms and suppresses invalid one-character reads', async () => {
  vi.useFakeTimers(); const fetcher = vi.fn().mockResolvedValue(response(page())); vi.stubGlobal('fetch', fetcher);
  render(<StudentDirectory />);
  await act(async () => { await vi.advanceTimersByTimeAsync(199); }); expect(fetcher).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(1); }); expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Find a borrower by name or email'), { target: { value: 'a' } });
  await act(async () => { await vi.advanceTimersByTimeAsync(500); }); expect(fetcher).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { name: 'Refine your search' })).toBeVisible();
});

test('newest query wins when an older response arrives late, with cancellation', async () => {
  const older = deferred<Response>(); let oldSignal: AbortSignal | undefined;
  vi.stubGlobal('fetch', vi.fn().mockImplementation((path: string, options: RequestInit) => {
    const q = new URL(path, 'http://local').searchParams.get('q');
    if (q === 'old') { oldSignal = options.signal as AbortSignal; return older.promise; }
    return Promise.resolve(response(q === 'new' ? page(maximum, '1') : page()));
  }));
  render(<StudentDirectory />); await screen.findByRole('heading', { name: 'No students yet' });
  const search = screen.getByLabelText('Find a borrower by name or email'); fireEvent.change(search, { target: { value: 'old' } });
  await waitFor(() => expect(oldSignal).toBeDefined());
  fireEvent.change(search, { target: { value: 'new' } }); await screen.findByRole('button', { name: 'Latest Student' });
  await act(async () => { older.resolve(response(page(first, '1'))); });
  expect(oldSignal?.aborted).toBe(true); expect(screen.queryByRole('button', { name: 'Alpha Student' })).not.toBeInTheDocument();
});

test('truthful totals, out-of-range page and query change resets the page', async () => {
  const fetcher = vi.fn().mockImplementation((path: string) => {
    const params = new URL(path, 'http://local').searchParams;
    return Promise.resolve(response(page(params.get('page') === '0' ? first : '', '2', Number(params.get('page')), 20, '1')));
  }); vi.stubGlobal('fetch', fetcher); render(<StudentDirectory />);
  await screen.findByText(/2 students in the directory/);
  fireEvent.change(screen.getByLabelText('Page number'), { target: { value: '10001' } }); fireEvent.click(screen.getByRole('button', { name: 'Go' }));
  await screen.findByRole('heading', { name: 'This page has no students' }); expect(screen.getByText(/2 students in the directory/)).toHaveTextContent('Page 10,001 of 1');
  fireEvent.change(screen.getByLabelText('Find a borrower by name or email'), { target: { value: 'al' } });
  await screen.findByRole('button', { name: 'Alpha Student' });
  expect(fetcher.mock.calls.at(-1)?.[0]).toContain('page=0');
});

test('selected borrower uses exact GET-by-ID and stays memory-only', async () => {
  const fetcher = vi.fn().mockImplementation((path: string) => Promise.resolve(response(path.includes('?') ? page(maximum, '1') : maximum)));
  vi.stubGlobal('fetch', fetcher); render(<StudentDirectory />);
  fireEvent.click(await screen.findByRole('button', { name: 'Select borrower Latest Student' }));
  await screen.findByRole('region', { name: 'Selected borrower' });
  expect(fetcher.mock.calls.some(([path]) => path === '/api/students/9223372036854775807')).toBe(true);
  expect(borrowerSelection.snapshot()?.id).toBe('9223372036854775807');
  expect(cache.get('student:9223372036854775807')).toMatchObject({ id: '9223372036854775807' });
  expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
});

test('duplicate submission blocked; recoverable conflict retains draft and accessible error focus', async () => {
  const write = deferred<Response>(); let writes = 0;
  vi.stubGlobal('fetch', vi.fn().mockImplementation((_path: string, options: RequestInit) => {
    if (options.method === 'POST') { writes++; return write.promise; }
    return Promise.resolve(response(page()));
  }));
  render(<StudentDirectory />); fireEvent.click(screen.getByRole('button', { name: 'Register student' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Student name'), { target: { value: ' Draft Name ' } });
  fireEvent.change(within(dialog).getByLabelText('Email address'), { target: { value: ' DUP@example.test ' } });
  const form = within(dialog).getByRole('button', { name: 'Register student' }).closest('form')!;
  fireEvent.submit(form); fireEvent.submit(form); expect(writes).toBe(1);
  await act(async () => { write.resolve(error('DUPLICATE_EMAIL', 409)); });
  expect(within(dialog).getByLabelText('Student name')).toHaveValue(' Draft Name ');
  expect(within(dialog).getByLabelText('Email address')).toHaveValue(' DUP@example.test ');
  expect(within(dialog).getByLabelText('Email address')).toHaveAccessibleDescription(/already registered/);
  expect(within(dialog).getByRole('alert').parentElement).toHaveFocus();
  expect(within(dialog).queryByText(/private SQL/)).not.toBeInTheDocument();
});

test('uncertain create requires read verification and does not replay; server response is authoritative', async () => {
  let writes = 0;
  const committed = '{"id":9007199254740993,"name":"Draft Student","email":"draft@example.test"}';
  vi.stubGlobal('fetch', vi.fn().mockImplementation((path: string, options: RequestInit) => {
    if (options.method === 'POST') { writes++; return Promise.reject(new TypeError('lost response')); }
    return Promise.resolve(response(path.includes('?') ? page(committed, '1') : committed));
  }));
  render(<StudentDirectory />); fireEvent.click(screen.getByRole('button', { name: 'Register student' }));
  const dialog = screen.getByRole('dialog'); fireEvent.change(within(dialog).getByLabelText('Student name'), { target: { value: ' Draft Student ' } });
  fireEvent.change(within(dialog).getByLabelText('Email address'), { target: { value: ' DRAFT@EXAMPLE.TEST ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Register student' }));
  await within(dialog).findByRole('button', { name: 'Verify latest record' }); expect(writes).toBe(1);
  expect(within(dialog).getByLabelText('Email address')).toBeDisabled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Verify latest record' }));
  await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
  expect(writes).toBe(1); expect(borrowerSelection.snapshot()).toEqual({ id: '9007199254740993', name: 'Draft Student', email: 'draft@example.test' });
});

test('missing detail leaves directory usable and sign-out prevents late private data returning', async () => {
  const late = deferred<Response>(); let readStarted = false;
  vi.stubGlobal('fetch', vi.fn().mockImplementation((path: string) => {
    if (path.includes('?')) return Promise.resolve(response(page(first, '1')));
    readStarted = true; return late.promise;
  }));
  privatePage(); fireEvent.click(await screen.findByRole('button', { name: 'Select borrower Alpha Student' }));
  await waitFor(() => expect(readStarted).toBe(true)); act(() => auth.clear());
  await act(async () => { late.resolve(response(first)); });
  expect(screen.getByText('Signed out')).toBeVisible(); expect(borrowerSelection.snapshot()).toBeNull(); expect(cache.get('student:9007199254740993')).toBeUndefined();
});

test('401 during a pending action clears access without retaining the draft or retrying', async () => {
  let writes = 0;
  vi.stubGlobal('fetch', vi.fn().mockImplementation((_path: string, options: RequestInit) => {
    if (options.method === 'POST') { writes++; return Promise.resolve(response('broken unauthorized body', 401)); }
    return Promise.resolve(response(page()));
  }));
  privatePage(); fireEvent.click(screen.getByRole('button', { name: 'Register student' }));
  const dialog = screen.getByRole('dialog'); fireEvent.change(within(dialog).getByLabelText('Student name'), { target: { value: 'Synthetic Name' } });
  fireEvent.change(within(dialog).getByLabelText('Email address'), { target: { value: 'synthetic@example.test' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Register student' }));
  await screen.findByText('Signed out'); expect(writes).toBe(1); expect(screen.queryByDisplayValue('Synthetic Name')).not.toBeInTheDocument();
});

test('selection can never be restored by a signed-out caller', () => {
  borrowerSelection.select({ id: id('9223372036854775807'), name: 'Maximum', email: 'maximum@example.test' });
  auth.clear(); borrowerSelection.select({ id: id('9223372036854775807'), name: 'Maximum', email: 'maximum@example.test' });
  expect(borrowerSelection.snapshot()).toBeNull();
});

test('uncertain registration finding a different existing record never promises to overwrite it', async () => {
  let writes = 0;
  const existing = '{"id":9007199254740993,"name":"Existing Student","email":"existing@example.test"}';
  vi.stubGlobal('fetch', vi.fn().mockImplementation((path: string, options: RequestInit) => {
    if (options.method === 'POST') { writes++; return Promise.reject(new TypeError('lost response')); }
    return Promise.resolve(response(path.includes('?') ? page(existing, '1') : existing));
  }));
  render(<StudentDirectory />); fireEvent.click(screen.getByRole('button', { name: 'Register student' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Student name'), { target: { value: 'Different Draft Name' } });
  fireEvent.change(within(dialog).getByLabelText('Email address'), { target: { value: 'existing@example.test' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Register student' }));
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Verify latest record' }));
  await within(dialog).findByText('This email is registered with different details. Check the existing student in the directory before choosing another attempt.');
  expect(within(dialog).queryByText(/replace its current details/)).not.toBeInTheDocument();
  expect(within(dialog).getByLabelText('Student name')).toHaveValue('Different Draft Name');
  expect(writes).toBe(1);
});
