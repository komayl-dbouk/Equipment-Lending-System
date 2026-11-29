import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { apiGet, apiMutate, ApiFailure } from '../../shared/api/client';
import { auth } from '../../shared/api/auth';
import { equipmentList, loan, loanList, student, type Equipment, type Student } from '../../shared/api/contracts';
import { beirutToday } from '../../shared/api/dates';
import { id, idToken } from '../../shared/api/ids';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { ErrorSummary } from '../../shared/ui/Feedback';
import { borrowerSelection } from '../students/selection';
import { useDirectory } from '../students/queries';
import { dateIssue, historyPath } from './model';

export function BorrowForm({ onSaved, onBusy, onRecovery }: { onRecovery?: (unknown: boolean) => void; onSaved: (message: string) => void; onBusy: (busy: boolean) => void }) {
  const selected = useSyncExternalStore(borrowerSelection.subscribe, borrowerSelection.snapshot, () => null);
  const [borrower, setBorrower] = useState<Student | null>(selected), [search, setSearch] = useState('');
  const directory = useDirectory(search, 0, 10);
  const [items, setItems] = useState<Equipment[]>([]), [itemsLoading, setItemsLoading] = useState(true), [itemQuery, setItemQuery] = useState('');
  const [equipmentId, setEquipmentId] = useState(''), [borrowingDate, setBorrowingDate] = useState<string>(beirutToday()), [dueDate, setDueDate] = useState('');
  const [review, setReview] = useState(false), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [checked, setChecked] = useState(false);
  const [message, setMessage] = useState(''), [issue, setIssue] = useState(''), [epoch, setEpoch] = useState(0);
  const busy = useRef(false), mounted = useRef(true), summary = useRef<HTMLDivElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (message && !pending) summary.current?.focus(); }, [message, pending]);
  useEffect(() => {
    const controller = new AbortController(); setItemsLoading(true);
    void apiGet('/api/equipment', equipmentList, { signal: controller.signal, queryKey: 'borrow:equipment' })
      .then(value => { if (!controller.signal.aborted) { setItems(value); setItemsLoading(false); } })
      .catch(error => { if (!controller.signal.aborted) { setItems([]); setItemsLoading(false); setMessage(error instanceof ApiFailure ? error.detail.message : 'Equipment unavailable. Retry the availability check.'); } });
    return () => controller.abort();
  }, [epoch]);
  const chosen = items.find(item => item.id === equipmentId);
  const choices = items.filter(item => item.available && `${item.name} ${item.inventoryCode}`.toLocaleLowerCase('en').includes(itemQuery.trim().toLocaleLowerCase('en')));
  async function prepare(event: FormEvent) {
    event.preventDefault(); if (busy.current || uncertain) return;
    const invalid = dateIssue(borrowingDate, dueDate);
    if (!borrower || !chosen?.available || invalid) { setIssue(invalid ?? 'Choose a borrower and an available item.'); setMessage('Check the borrowing details.'); return; }
    busy.current = true; setPending(true); onBusy(true); setMessage(''); setIssue(''); const generation = auth.generation();
    try {
      const [currentBorrower, currentItems] = await Promise.all([
        apiGet(`/api/students/${borrower.id}`, student), apiGet('/api/equipment', equipmentList)
      ]);
      if (!mounted.current || generation !== auth.generation()) return;
      setBorrower(currentBorrower); setItems(currentItems);
      if (!currentItems.some(item => item.id === equipmentId && item.available)) { setMessage('That item is no longer available. Choose another item; your dates have been kept.'); return; }
      setReview(true);
    } catch (error) { if (mounted.current && generation === auth.generation()) setMessage(error instanceof ApiFailure ? error.detail.message : 'The review could not be verified. Try the read again.'); }
    finally { busy.current = false; if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); } }
  }
  async function confirm() {
    if (busy.current || uncertain || !borrower || !chosen) return;
    busy.current = true; setPending(true); onBusy(true); setMessage(''); const generation = auth.generation();
    try {
      const saved = await apiMutate('POST', '/api/loans', { studentId: idToken(borrower.id), equipmentId: idToken(id(equipmentId)), borrowingDate, dueDate }, loan,
        { mutationKey: 'loan:borrow', expectedStatus: 201, invalidate: ['equipment:', 'loans:', 'overdue:', 'overview:', 'student:', 'students:'] });
      if (!mounted.current || generation !== auth.generation()) return;
      if (saved.studentId !== borrower.id || saved.equipmentId !== equipmentId || saved.borrowingDate !== borrowingDate || saved.dueDate !== dueDate || saved.returnDate !== null) throw new Error('Unconfirmed loan identity');
      borrowerSelection.select(borrower); onSaved(`${chosen.name} borrowed successfully. The recorded history is refreshed.`);
    } catch (error) {
      if (!mounted.current || generation !== auth.generation()) return;
      const detail = error instanceof ApiFailure ? error.detail : undefined;
      const unknown = !detail || detail.code === 'WRITE_OUTCOME_UNKNOWN'; setUncertain(unknown); onRecovery?.(unknown); setChecked(false);
      setMessage(unknown ? 'The outcome is unconfirmed. Check committed history before another attempt.' : detail.message);
      if (!unknown) setReview(false);
      if (detail?.code === 'EQUIPMENT_UNAVAILABLE' || detail?.code === 'EQUIPMENT_NOT_FOUND') setEpoch(value => value + 1);
    } finally { busy.current = false; if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); } }
  }
  async function verify() {
    if (busy.current || !borrower) return;
    busy.current = true; setPending(true); onBusy(true); const generation = auth.generation();
    try {
      const history = await apiGet(historyPath(borrower.id, equipmentId), loanList);
      if (!mounted.current || generation !== auth.generation()) return;
      const matching = history.some(item => item.studentId === borrower.id && item.equipmentId === equipmentId && item.borrowingDate === borrowingDate && item.dueDate === dueDate && item.returnDate === null);
      if (matching) { onSaved('Matching active borrowing verified in committed history. No request was replayed.'); return; }
      setChecked(true); setMessage('No matching active borrowing was found in this read. The earlier outcome is still unconfirmed. Check history before explicitly enabling a new attempt.');
    } catch (error) { if (mounted.current && generation === auth.generation()) setMessage(error instanceof ApiFailure ? error.detail.message : 'History verification unavailable. Keep this draft and retry the read.'); }
    finally { busy.current = false; if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); } }
  }
  return <form onSubmit={prepare} noValidate className="loan-form">
    <p>Choose the person, item and dates, then review before recording the loan.</p>
    {message && <div ref={summary} tabIndex={-1}><ErrorSummary title={uncertain ? 'Check the recorded outcome' : 'Review the borrowing details'}>{message}</ErrorSummary></div>}
    {!review && !uncertain ? <>
      <Field id="borrow-student-search" label="Search borrowers by name or email" value={search} disabled={pending} onChange={event => setSearch(event.target.value)} error={directory.issue} autoComplete="off" />
      {directory.state.status === 'loading' ? <p role="status">Finding borrowers…</p> : directory.state.status === 'error' ? <p role="alert">Borrower search unavailable. <button type="button" onClick={directory.refresh}>Retry search</button></p> : directory.state.data && <><p className="muted">First {directory.state.data.items.length} of {directory.state.data.totalElements} server matches. Refine the search to find another borrower.</p><div className="loan-choice-list" aria-label="Borrower choices">{directory.state.data.items.map(item => <button type="button" key={item.id} disabled={pending} aria-pressed={borrower?.id === item.id} onClick={() => setBorrower(item)}>{item.name}<small>{item.email}</small></button>)}</div></>}
      {borrower && <p role="status">Selected borrower: <strong>{borrower.name}</strong></p>}
      <Field id="borrow-equipment-search" label="Search available equipment" value={itemQuery} disabled={pending} onChange={event => setItemQuery(event.target.value)} />
      <label className="loan-select" htmlFor="borrow-equipment">Equipment<select id="borrow-equipment" value={equipmentId} disabled={pending || itemsLoading} onChange={event => setEquipmentId(event.target.value)}><option value="">Choose an available item</option>{choices.map(item => <option key={item.id} value={item.id}>{item.name} · {item.inventoryCode}</option>)}</select></label>
      {itemsLoading ? <p role="status">Checking availability…</p> : !choices.length && <p>No available equipment matches. Refresh or change the search.</p>}
      <button type="button" className="loan-text-button" disabled={pending} onClick={() => setEpoch(value => value + 1)}>Refresh availability</button>
      <div className="loan-date-grid"><Field id="borrowing-date" label="Borrowing date" type="date" value={borrowingDate} disabled={pending} onChange={event => setBorrowingDate(event.target.value)} error={issue} /><Field id="due-date" label="Due date" type="date" value={dueDate} disabled={pending} onChange={event => setDueDate(event.target.value)} /></div>
      <p className="muted">Due date must be after borrowing date. Future dates are allowed; dates use the Beirut calendar day.</p>
      <Button type="submit" pending={pending}>Review borrowing</Button>
    </> : <section className="loan-review" aria-label="Borrowing review"><h3>Ready for the handover</h3><dl><dt>Borrower</dt><dd>{borrower?.name}</dd><dt>Equipment</dt><dd>{chosen?.name ?? 'Equipment details unavailable'}</dd><dt>Borrowing date</dt><dd>{borrowingDate}</dd><dt>Due date</dt><dd>{dueDate}</dd></dl><p>Availability is checked again by the server when you confirm. This review does not reserve the item.</p>
      {uncertain ? <><Button type="button" pending={pending} onClick={verify}>Verify committed history</Button>{checked && <Button type="button" disabled={pending} onClick={() => { setUncertain(false); onRecovery?.(false); setReview(false); setMessage('Draft retained. A new attempt requires another review and confirmation.'); setEpoch(value => value + 1); }}>I checked history; enable a new review</Button>}</> : <div className="control-row"><Button type="button" pending={pending} onClick={confirm}>Confirm borrowing</Button><Button type="button" className="loan-secondary" disabled={pending} onClick={() => setReview(false)}>Change details</Button></div>}
    </section>}
  </form>;
}
