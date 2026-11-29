import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiGet, apiMutate, ApiFailure, serializeMutation } from '../../shared/api/client';
import { auth } from '../../shared/api/auth';
import { id } from '../../shared/api/ids';
import { calendarDate } from '../../shared/api/dates';
import type { Equipment, Loan } from '../../shared/api/contracts';
import { borrowerSelection } from '../students/selection';
import { BorrowForm } from './BorrowForm';
import { ReturnForm } from './ReturnForm';
import LoanDesk from './LoanDesk';
vi.mock('../../shared/api/client', async original => ({ ...await original<typeof import('../../shared/api/client')>(), apiGet: vi.fn(), apiMutate: vi.fn() }));
const person = { id: id('9223372036854775807'), name: 'Synthetic Borrower', email: 'synthetic@example.test' };
const item: Equipment = { id: id('9007199254740993'), inventoryCode: 'CAM-1', name: 'Synthetic Camera', category: 'Media', description: null, available: true };
const record: Loan = { id: id('9007199254740995'), studentId: person.id, equipmentId: item.id, borrowingDate: calendarDate('2090-06-01'), dueDate: calendarDate('2090-06-02'), returnDate: null };
let items: Equipment[], history: Loan[];
beforeEach(() => {
  const ticket = auth.begin('synthetic-staff', 'synthetic-password'); auth.confirm(ticket); borrowerSelection.select(person);
  items = [item]; history = [record]; vi.mocked(apiMutate).mockReset();
  vi.mocked(apiGet).mockImplementation(async path => {
    if (path === '/api/equipment') return items as never;
    if (path === '/api/loans/overdue') return [] as never;
    if (path.startsWith('/api/loans')) return history as never;
    if (path.startsWith('/api/students/lookup')) return { items: [person], missingIds: [] } as never;
    if (path.startsWith('/api/students?')) return { items: [person], page: 0, size: 10, totalElements: '1', totalPages: '1' } as never;
    return person as never;
  });
});
afterEach(() => { act(() => auth.clear()); vi.clearAllMocks(); });
async function reviewBorrow() {
  fireEvent.change(await screen.findByLabelText('Equipment'), { target: { value: item.id } });
  await waitFor(() => expect(screen.getByLabelText('Equipment')).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText('Equipment'), { target: { value: item.id } });
  fireEvent.change(screen.getByLabelText('Borrowing date'), { target: { value: record.borrowingDate } });
  fireEvent.change(screen.getByLabelText('Due date'), { target: { value: record.dueDate } });
  fireEvent.click(screen.getByRole('button', { name: 'Review borrowing' }));
  await screen.findByRole('region', { name: 'Borrowing review' });
}
test('borrowing review is read-only, exact-ID confirmation is single-flight and future dates stay valid', async () => {
  const saved = vi.fn(), busy = vi.fn(); let finish!: (value: Loan) => void;
  vi.mocked(apiMutate).mockImplementation(() => new Promise(resolve => { finish = resolve as typeof finish; }));
  render(<BorrowForm onSaved={saved} onBusy={busy}/>); await reviewBorrow(); expect(apiMutate).not.toHaveBeenCalled();
  const confirm = screen.getByRole('button', { name: 'Confirm borrowing' }); fireEvent.click(confirm); fireEvent.click(confirm);
  expect(apiMutate).toHaveBeenCalledTimes(1); expect(confirm).toBeDisabled();
  const payload = vi.mocked(apiMutate).mock.calls[0][2];
  expect(serializeMutation(payload)).toContain('"studentId":9223372036854775807');
  expect(serializeMutation(payload)).toContain('"equipmentId":9007199254740993');
  await act(async () => finish(record)); expect(saved).toHaveBeenCalledTimes(1); expect(busy).toHaveBeenLastCalledWith(false);
});
test('availability conflict preserves draft and refreshes authoritative choices without another write', async () => {
  vi.mocked(apiMutate).mockImplementation(async () => { items = [{ ...item, available: false }]; throw new ApiFailure({ status: 409, code: 'EQUIPMENT_UNAVAILABLE', message: 'Already on loan.', fieldErrors: {} }); });
  render(<BorrowForm onSaved={vi.fn()} onBusy={vi.fn()}/>); await reviewBorrow(); fireEvent.click(screen.getByRole('button', { name: 'Confirm borrowing' }));
  await screen.findByText('Already on loan.'); expect(screen.getByLabelText('Borrowing date')).toHaveValue(record.borrowingDate);
  expect(screen.getByLabelText('Due date')).toHaveValue(record.dueDate);
  await screen.findByText('No available equipment matches. Refresh or change the search.'); expect(apiMutate).toHaveBeenCalledTimes(1);
});
test('uncertain borrowing is read-verified without replay', async () => {
  const saved = vi.fn(); vi.mocked(apiMutate).mockRejectedValue(new ApiFailure({ status: 0, code: 'WRITE_OUTCOME_UNKNOWN', message: 'Unknown.', fieldErrors: {} }));
  render(<BorrowForm onSaved={saved} onBusy={vi.fn()}/>); await reviewBorrow(); fireEvent.click(screen.getByRole('button', { name: 'Confirm borrowing' }));
  await screen.findByRole('button', { name: 'Verify committed history' }); expect(screen.queryByRole('button', { name: 'Confirm borrowing' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Verify committed history' }));
  await waitFor(() => expect(saved).toHaveBeenCalledWith(expect.stringContaining('verified'))); expect(apiMutate).toHaveBeenCalledTimes(1);
});
test('return date validation rejects earlier dates but permits the same future borrowing day', async () => {
  const saved = vi.fn(); vi.mocked(apiMutate).mockResolvedValue({ ...record, returnDate: record.borrowingDate });
  render(<ReturnForm original={record} onSaved={saved} onBusy={vi.fn()} onRecovery={vi.fn()}/>);
  await screen.findByLabelText('Return date'); fireEvent.change(screen.getByLabelText('Return date'), { target: { value: '2090-05-31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm return' })); await screen.findByText('Return date must not precede borrowing date.'); expect(apiMutate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Return date'), { target: { value: record.borrowingDate } }); fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(1)); expect(apiMutate).toHaveBeenCalledWith('POST', `/api/loans/${record.id}/return`, { returnDate: record.borrowingDate }, expect.any(Function), expect.objectContaining({ expectedStatus: 200 }));
});
test('already returned history cannot be overwritten or submitted again', async () => {
  history = [{ ...record, returnDate: calendarDate('2090-06-03') }];
  render(<ReturnForm original={record} onSaved={vi.fn()} onBusy={vi.fn()} onRecovery={vi.fn()}/>);
  await screen.findByText('Already returned on 2090-06-03. This date cannot be changed.'); expect(screen.queryByRole('button', { name: 'Confirm return' })).not.toBeInTheDocument(); expect(apiMutate).not.toHaveBeenCalled();
});
test('a return race verifies the existing committed date and never overwrites it', async () => {
  const saved = vi.fn(); vi.mocked(apiMutate).mockImplementation(async () => { history = [{ ...record, returnDate: calendarDate('2090-06-03') }]; throw new ApiFailure({ status: 409, code: 'LOAN_ALREADY_RETURNED', message: 'Returned.', fieldErrors: {} }); });
  render(<ReturnForm original={record} onSaved={saved} onBusy={vi.fn()} onRecovery={vi.fn()}/>); await screen.findByLabelText('Return date');
  fireEvent.change(screen.getByLabelText('Return date'), { target: { value: '2090-06-04' } }); fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Verify committed return' }));
  await waitFor(() => expect(saved).toHaveBeenCalledWith(expect.stringContaining('2090-06-03'))); expect(apiMutate).toHaveBeenCalledTimes(1);
});
test('history consumes exact AND filters and resolves names in a bounded page batch', async () => {
  render(<MemoryRouter initialEntries={[`/loans?state=all&studentId=${person.id}&equipmentId=${item.id}`]}><LoanDesk/></MemoryRouter>);
  await screen.findByRole('heading', { name: item.name });
  await waitFor(() => expect(within(screen.getByRole('list', { name: 'Lending history' })).getByText(person.name)).toBeVisible());
  expect(apiGet).toHaveBeenCalledWith(`/api/loans?studentId=${person.id}&equipmentId=${item.id}`, expect.any(Function), expect.any(Object));
  expect(apiGet).toHaveBeenCalledWith(`/api/students/lookup?ids=${person.id}`, expect.any(Function), expect.any(Object));
});
test('invalid linked references do not silently become unfiltered history', async () => {
  render(<MemoryRouter initialEntries={['/loans?studentId=01']}><LoanDesk/></MemoryRouter>);
  await screen.findByRole('heading', { name: 'History unavailable' });
  expect(vi.mocked(apiGet).mock.calls.some(([path]) => path === '/api/loans')).toBe(false);
});
