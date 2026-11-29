import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiFailure, apiGet, apiMutate } from '../../shared/api/client';
import { student, studentPage, type Student } from '../../shared/api/contracts';
import { auth } from '../../shared/api/auth';
import { cache } from '../../shared/api/cache';
import { Field } from '../../shared/ui/Field';
import { Button } from '../../shared/ui/Button';
import { ErrorSummary } from '../../shared/ui/Feedback';
import { directoryPath, studentKey } from './queries';

type Props = { initial: Student | null; open: boolean; onSaved: (value: Student, verified: boolean) => void;
  onBusy: (busy: boolean) => void; onRecovery: (uncertain: boolean) => void };
type Fields = { name?: string; email?: string };
export function validateDraft(name: string, email: string): Fields {
  const errors: Fields = {};
  if (!name.trim()) errors.name = 'Enter the student’s name.';
  else if (name.length > 120) errors.name = 'Use at most 120 characters, including spaces.';
  else if (name.includes('\0')) errors.name = 'Remove the unsupported character.';
  if (!email.trim()) errors.email = 'Enter an email address.';
  else if (email.length > 254) errors.email = 'Use at most 254 characters, including spaces.';
  else if (email.includes('\0')) errors.email = 'Remove the unsupported character.';
  return errors;
}
export function StudentEditor({ initial, open, onSaved, onBusy, onRecovery }: Props) {
  const prefix = useId();
  const [name, setName] = useState(initial?.name ?? ''), [email, setEmail] = useState(initial?.email ?? '');
  const [fields, setFields] = useState<Fields>({}), [message, setMessage] = useState('');
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false);
  const [checking, setChecking] = useState(false), [checked, setChecked] = useState(false);
  const [verification, setVerification] = useState('');
  const summary = useRef<HTMLDivElement>(null), pendingRef = useRef(false), mounted = useRef(true);
  const verifyController = useRef<AbortController | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; verifyController.current?.abort(); }; }, []);
  useEffect(() => { if (message && open) summary.current?.focus(); }, [message, open, fields]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pendingRef.current || uncertain) return;
    const invalid = validateDraft(name, email); setFields(invalid); setMessage('');
    if (Object.keys(invalid).length) { setMessage('Check the highlighted fields.'); return; }
    pendingRef.current = true; setPending(true); onBusy(true); setVerification('');
    const generation = auth.generation();
    try {
      const value = await apiMutate(initial ? 'PUT' : 'POST', initial ? `/api/students/${initial.id}` : '/api/students',
        { name, email }, student, { mutationKey: initial ? `student:edit:${initial.id}` : 'student:register',
          invalidate: ['students:', 'student:', 'loans:', 'overdue:', 'overview:'] });
      if (!mounted.current || generation !== auth.generation()) return;
      cache.set(studentKey(value.id), value); onSaved(value, false);
    } catch (error) {
      if (!mounted.current || generation !== auth.generation()) return;
      const detail = error instanceof ApiFailure ? error.detail : undefined;
      const unknown = detail?.code === 'WRITE_OUTCOME_UNKNOWN';
      setUncertain(unknown); setChecked(false); onRecovery(unknown);
      setFields(detail?.code === 'DUPLICATE_EMAIL' ? { email: 'This email is already registered. Use the existing record or another email.' } :
        { ...('name' in (detail?.fieldErrors ?? {}) ? { name: 'Check this name.' } : {}),
          ...('email' in (detail?.fieldErrors ?? {}) ? { email: 'Check this email address.' } : {}) });
      setMessage(unknown ? 'We could not confirm the result. Verify the latest server record before another attempt.' :
        detail?.status === 404 ? 'This student is no longer available. Your draft has been kept.' :
          detail?.message ?? 'We could not confirm the result. Verify the latest server record before another attempt.');
      if (!detail) { setUncertain(true); onRecovery(true); }
    } finally {
      pendingRef.current = false;
      if (mounted.current && generation === auth.generation()) { setPending(false); onBusy(false); }
    }
  }
  async function verify() {
    if (checking) return;
    const generation = auth.generation(), controller = new AbortController(); verifyController.current = controller;
    setChecking(true); setVerification(''); setChecked(false);
    try {
      let current: Student | undefined;
      if (initial) current = await apiGet(`/api/students/${initial.id}`, student, { signal: controller.signal });
      else {
        const page = await apiGet(directoryPath(email.trim().toLowerCase(), 0, 50), studentPage, { signal: controller.signal });
        const match = page.items.find(value => value.email === email.trim().toLowerCase());
        if (match) current = await apiGet(`/api/students/${match.id}`, student, { signal: controller.signal });
      }
      if (!mounted.current || controller.signal.aborted || generation !== auth.generation()) return;
      if (current && current.name === name.trim() && current.email === email.trim().toLowerCase()) {
        cache.set(studentKey(current.id), current); onRecovery(false); onSaved(current, true); return;
      }
      setChecked(true);
      setVerification(current ? initial ? 'The latest record differs from your draft. A new save will replace its current details.' :
        'This email is registered with different details. Check the existing student in the directory before choosing another attempt.' :
        'No exact record was found on the verified result page. This does not prove the earlier write did not commit. Check the directory before choosing to retry.');
    } catch (error) {
      if (!mounted.current || controller.signal.aborted || generation !== auth.generation()) return;
      setVerification(error instanceof ApiFailure ? error.detail.message : 'Verification is unavailable. Keep the draft and try the read again.');
    } finally { if (mounted.current && generation === auth.generation()) setChecking(false); }
  }
  return <form onSubmit={submit} noValidate className="student-editor">
    <p>Names and email help staff identify the right borrower. Spaces are trimmed and email is normalized by the server.</p>
    <Field id={`${prefix}-name`} label="Student name" value={name} onChange={event => setName(event.target.value)}
      disabled={pending || uncertain} error={fields.name} autoComplete="off" required aria-describedby={`${prefix}-name-help`} />
    <p id={`${prefix}-name-help`} className="student-help">Up to 120 characters, including spaces.</p>
    <Field id={`${prefix}-email`} label="Email address" inputMode="email" value={email} onChange={event => setEmail(event.target.value)}
      disabled={pending || uncertain} error={fields.email} autoComplete="off" required aria-describedby={`${prefix}-email-help`} />
    <p id={`${prefix}-email-help`} className="student-help">Up to 254 characters. Use the student’s current email address.</p>
    {message && <div ref={summary} tabIndex={-1}><ErrorSummary title={uncertain ? 'Result not confirmed' : 'Please review the draft'}>
      <p>{message}</p>{Object.entries(fields).map(([field, value]) => <p key={field}><a href={`#${prefix}-${field}`}>{value}</a></p>)}
    </ErrorSummary></div>}
    {verification && <p role="status">{verification}</p>}
    {uncertain ? <div className="control-row"><Button type="button" pending={checking} onClick={verify}>Verify latest record</Button>
      {checked && <Button type="button" onClick={() => { setUncertain(false); onRecovery(false); setMessage('Your draft is ready for an explicit new attempt. The earlier outcome remains unconfirmed.'); }}>I checked; enable another attempt</Button>}</div> :
      <Button type="submit" pending={pending}>{initial ? 'Save changes' : 'Register student'}</Button>}
  </form>;
}
