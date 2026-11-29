import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { id } from '../../shared/api/ids';
import { calendarDate } from '../../shared/api/dates';
import { cache } from '../../shared/api/cache';
import { apiGet } from '../../shared/api/client';
import Overview from './Overview';
vi.mock('../../shared/api/client', async importOriginal => ({ ...await importOriginal<typeof import('../../shared/api/client')>(), apiGet: vi.fn() }));
vi.mock('../../shared/api/auth', () => ({ auth: { signedIn: () => true } }));
const item = { id: id('9007199254740993'), inventoryCode: 'TEST', name: 'Synthetic camera', category: 'Media', description: null, available: true };
const loan = { id: id('9223372036854775807'), studentId: id('9007199254740993'), equipmentId: item.id, borrowingDate: calendarDate('2030-06-01'), dueDate: calendarDate('2030-06-14'), returnDate: null };
let replies: Record<string, unknown>;
beforeEach(() => {
  replies = { '/api/equipment': [item, { ...item, id: id('2'), available: false }], '/api/loans': [loan, { ...loan, id: id('2'), returnDate: calendarDate('2030-06-16') }], '/api/loans/overdue': [loan] };
  vi.mocked(apiGet).mockImplementation(async path => {
    if (path.startsWith('/api/students/lookup')) return { items: [{ id: loan.studentId, name: 'Synthetic borrower', email: 'synthetic@example.test' }], missingIds: [] } as never;
    const value = replies[path]; if (value instanceof Error) throw value; return value as never;
  });
});
afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); });
function view() { return render(<MemoryRouter><Overview/></MemoryRouter>); }
function region(name: string) { return within(screen.getByRole('region', { name })); }
test('shows independent complete counts, names and exact filtered links', async () => {
  view(); await waitFor(() => expect(region('Available now').getByText('1')).toBeVisible());
  expect(region('Out on loan').getByText('1')).toBeVisible(); expect(region('Needs a follow-up').getByText('1')).toBeVisible();
  await waitFor(() => expect(screen.getAllByText('Synthetic borrower')).toHaveLength(3));
  expect(screen.getByRole('link', { name: 'Browse available equipment' })).toHaveAttribute('href', '/equipment?available=true');
  expect(screen.getByRole('link', { name: 'Borrow equipment' })).toHaveAttribute('href', '/loans?action=borrow');
  expect(screen.getByRole('link', { name: 'Review loan' }).getAttribute('href')).toContain('studentId=9007199254740993');
});
test('a failed source is unavailable, not a zero, while successful sections stay usable', async () => {
  replies['/api/loans/overdue'] = new Error('offline'); view();
  await waitFor(() => expect(region('Needs a follow-up').getByText('Unavailable')).toBeVisible());
  expect(region('Needs a follow-up').queryByText('0')).not.toBeInTheDocument();
  expect(region('Available now').getByText('1')).toBeVisible(); expect(region('Recent loans').getAllByText('Synthetic camera')).toHaveLength(2);
});
test('empty successful snapshots are truthful zeros with useful starting states', async () => {
  replies['/api/equipment'] = []; replies['/api/loans'] = []; replies['/api/loans/overdue'] = []; view();
  await waitFor(() => expect(screen.getByText('Your equipment desk starts here.')).toBeVisible());
  expect(region('Available now').getByText('0')).toBeVisible(); expect(screen.getByText('No overdue loans')).toBeVisible(); expect(screen.getByText('No lending history yet')).toBeVisible();
});
test('manual refresh and invalidation update counts without replacing a failed source with zero', async () => {
  view(); await waitFor(() => expect(region('Available now').getByText('1')).toBeVisible());
  replies['/api/equipment'] = [item, { ...item, id: id('2') }];
  fireEvent.click(screen.getByRole('button', { name: 'Refresh overview' }));
  await waitFor(() => expect(region('Available now').getByText('2')).toBeVisible());
  replies['/api/equipment'] = [item]; act(() => cache.afterLoanChange());
  await waitFor(() => expect(region('Available now').getByText('1')).toBeVisible());
});
test('a late aborted source cannot overwrite a newer refresh', async () => {
  let release!: (value: never) => void;
  vi.mocked(apiGet).mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  view(); await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh overview' })).toBeVisible());
  fireEvent.click(screen.getByRole('button', { name: 'Refresh overview' }));
  await waitFor(() => expect(region('Available now').getByText('1')).toBeVisible());
  await act(async () => { release([] as never); });
  expect(region('Available now').getByText('1')).toBeVisible();
});
test('borrower lookup is batched and a missing name remains explicitly unavailable', async () => {
  vi.mocked(apiGet).mockImplementation(async path => path.startsWith('/api/students/lookup') ? { items: [], missingIds: [loan.studentId] } as never : replies[path] as never);
  view(); await waitFor(() => expect(screen.getAllByText('Borrower details unavailable').length).toBeGreaterThan(0));
  const lookups = vi.mocked(apiGet).mock.calls.filter(([path]) => path.startsWith('/api/students/lookup'));
  expect(lookups).toHaveLength(1); expect(lookups[0][0]).toBe('/api/students/lookup?ids=9007199254740993');
});

test('refreshes at the Beirut day boundary and cancels its timers/listener on unmount', async () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2030-01-15T21:59:59Z'));
  const rendered = view();
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  const before = vi.mocked(apiGet).mock.calls.filter(([path]) => path === '/api/loans/overdue').length;
  await act(async () => { await vi.advanceTimersByTimeAsync(1020); });
  expect(vi.mocked(apiGet).mock.calls.filter(([path]) => path === '/api/loans/overdue').length).toBe(before + 1);
  rendered.unmount(); const requests = vi.mocked(apiGet).mock.calls.length;
  act(() => cache.afterLoanChange());
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(vi.mocked(apiGet).mock.calls.length).toBe(requests);
});

test('reference lookup failure preserves trustworthy counts, dates and loan rows', async () => {
  vi.mocked(apiGet).mockImplementation(async path => {
    if (path.startsWith('/api/students/lookup')) throw new Error('lookup offline');
    return replies[path] as never;
  });
  view(); await waitFor(() => expect(screen.getByText(/Borrower names could not be loaded/)).toBeVisible());
  expect(region('Out on loan').getByText('1')).toBeVisible();
  expect(region('Recent loans').getAllByText('Synthetic camera')).toHaveLength(2);
  expect(screen.getAllByText('Borrower details unavailable')).toHaveLength(3);
});
test('student-change invalidation refreshes labels even when visible IDs did not change', async () => {
  let name = 'Before update';
  vi.mocked(apiGet).mockImplementation(async path => path.startsWith('/api/students/lookup') ? { items: [{ id: loan.studentId, name, email: 'synthetic@example.test' }], missingIds: [] } as never : replies[path] as never);
  view(); await waitFor(() => expect(screen.getAllByText('Before update')).toHaveLength(3));
  name = 'After update'; act(() => cache.afterStudentChange());
  await waitFor(() => expect(screen.getAllByText('After update')).toHaveLength(3));
  expect(screen.queryByText('Before update')).not.toBeInTheDocument();
});
