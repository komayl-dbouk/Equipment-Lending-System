import { useEffect, useRef, useState } from 'react';
import { apiGet, apiMutate, ApiFailure } from '../../shared/api/client';
import { auth } from '../../shared/api/auth';
import { equipmentList, loan, loanList, student, type Loan } from '../../shared/api/contracts';
import { beirutToday } from '../../shared/api/dates';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { ErrorSummary } from '../../shared/ui/Feedback';
import { historyPath, returnIssue } from './model';

export function ReturnForm({ original, onSaved, onBusy, onRecovery }: {
  original: Loan; onSaved: (message: string) => void; onBusy: (busy: boolean) => void; onRecovery: (unknown: boolean) => void;
}) {
  const [date, setDate] = useState<string>(beirutToday()), [context, setContext] = useState<{ borrower: string; equipment: string; record: Loan } | null>(null);
  const [loading, setLoading] = useState(true), [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState(''), [issue, setIssue] = useState(''), [epoch, setEpoch] = useState(0), [checked, setChecked] = useState(false);
  const mounted = useRef(true), busy = useRef(false), summary = useRef<HTMLDivElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (message && !pending) summary.current?.focus(); }, [message, pending]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setContext(null);
    void Promise.all([
      apiGet(`/api/students/${original.studentId}`, student, { signal: controller.signal }),
      apiGet('/api/equipment', equipmentList, { signal: controller.signal }),
      apiGet(historyPath(original.studentId, original.equipmentId), loanList, { signal: controller.signal })
    ]).then(([borrower, equipment, history]) => {
      if (controller.signal.aborted) return;
      const record = history.find(item => item.id === original.id), item = equipment.find(value => value.id === original.equipmentId);
      if (!record || !item) { setMessage('This loan or its equipment is no longer available in the verified history. Refresh the lending desk.'); return; }
      setContext({ borrower: borrower.name, equipment: item.name, record });
    }).catch(error => { if (!controller.signal.aborted) setMessage(error instanceof ApiFailure ? error.detail.message : 'The return details could not be verified.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [original, epoch]);
  async function confirm() {
    if (busy.current || uncertain || !context || context.record.returnDate !== null) return;
    const invalid = returnIssue(context.record.borrowingDate, date);
    if (invalid) { setIssue(invalid); setMessage('Check the return date.'); return; }
    busy.current = true; setPending(true); onBusy(true); setMessage(''); setIssue(''); const generation = auth.generation();
    try {
      const saved = await apiMutate('POST', `/api/loans/${original.id}/return`, { returnDate: date }, loan,
        { mutationKey: `loan:return:${original.id}`, expectedStatus: 200, invalidate: ['loans:', 'equipment:', 'overdue:', 'overview:', 'student:', 'students:'] });
      if (!mounted.current || generation !== auth.generation()) return;
      if (saved.id !== original.id || saved.studentId !== original.studentId || saved.equipmentId !== original.equipmentId ||
          saved.borrowingDate !== original.borrowingDate || saved.dueDate !== original.dueDate || saved.returnDate !== date) throw new Error('Unconfirmed return identity');
      onSaved(`${context.equipment} returned successfully. History keeps its original borrowing details.`);
    } catch (error) {
      if (!mounted.current || generation !== auth.generation()) return;
      const detail = error instanceof ApiFailure ? error.detail : undefined;
      const unknown = !detail || detail.code === 'WRITE_OUTCOME_UNKNOWN' || detail.code === 'LOAN_ALREADY_RETURNED';
      setUncertain(unknown); onRecovery(unknown); setChecked(false);
      setMessage(unknown ? 'Check the committed return before another attempt. An existing return date will never be overwritten.' : detail.message);
      if (detail?.code === 'LOAN_NOT_FOUND') setEpoch(value => value + 1);
    } finally { busy.current = false; if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); } }
  }
  async function verify() {
    if (busy.current) return;
    busy.current = true; setPending(true); onBusy(true); const generation = auth.generation();
    try {
      const history = await apiGet(historyPath(original.studentId, original.equipmentId), loanList);
      if (!mounted.current || generation !== auth.generation()) return;
      const current = history.find(item => item.id === original.id);
      if (current?.returnDate) { onRecovery(false); onSaved(`Return verified on ${current.returnDate}. The recorded date was preserved; no request was replayed.`); return; }
      setChecked(Boolean(current)); setMessage(current ? 'This read still shows an active loan. The earlier outcome remains unconfirmed; review history before explicitly enabling another attempt.' : 'The original loan is unavailable in this history. No new write was sent.');
    } catch (error) { if (mounted.current && generation === auth.generation()) setMessage(error instanceof ApiFailure ? error.detail.message : 'Return verification unavailable. Retry the read.'); }
    finally { busy.current = false; if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); } }
  }
  return <div className="loan-form">
    {message && <div ref={summary} tabIndex={-1}><ErrorSummary title="Review the return">{message}</ErrorSummary></div>}
    {loading ? <p role="status">Verifying borrower, equipment and current history…</p> : !context ? <Button onClick={() => setEpoch(value => value + 1)}>Retry return details</Button> : <>
      <dl className="loan-review"><dt>Equipment</dt><dd>{context.equipment}</dd><dt>Borrower</dt><dd>{context.borrower}</dd><dt>Borrowed</dt><dd>{context.record.borrowingDate}</dd><dt>Due</dt><dd>{context.record.dueDate}</dd></dl>
      {context.record.returnDate ? <><p role="status">Already returned on {context.record.returnDate}. This date cannot be changed.</p><Button onClick={() => onSaved(`Existing return verified on ${context.record.returnDate}. No new write was sent.`)}>Close verified return</Button></> : <>
        <Field id="return-date" label="Return date" type="date" value={date} disabled={pending || uncertain} onChange={event => setDate(event.target.value)} error={issue} aria-describedby="return-date-help" />
        <p id="return-date-help" className="muted">On or after the borrowing date. Future dates are allowed. Confirm only when the handover is recorded.</p>
        {uncertain ? <><Button pending={pending} onClick={verify}>Verify committed return</Button>{checked && <Button disabled={pending} onClick={() => { setUncertain(false); onRecovery(false); setMessage('A new attempt requires your explicit confirmation.'); }}>I checked history; enable confirmation</Button>}</> : <Button pending={pending} onClick={confirm}>Confirm return</Button>}
      </>}
    </>}
  </div>;
}
