import { FormEvent, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { auth } from '../shared/api/auth';
import { apiGet, equipmentList, type ApiFailure } from '../shared/api/client';
import { Button } from '../shared/ui/Button';
import { ErrorSummary } from '../shared/ui/Feedback';
import { Field } from '../shared/ui/Field';

function safeDestination(value: unknown): string { return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/overview'; }
export default function SignIn() {
  const navigate = useNavigate(); const location = useLocation(); const passwordRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState(''); const [message, setMessage] = useState<string>(); const [pending, setPending] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); const password = passwordRef.current?.value ?? ''; passwordRef.current && (passwordRef.current.value = ''); setMessage(undefined); setPending(true);
    try { auth.set(username, password); await apiGet('/api/equipment', equipmentList); navigate(safeDestination((location.state as { from?: unknown } | null)?.from), { replace: true }); }
    catch (failure) { auth.clear(); setMessage((failure as ApiFailure).detail?.status === 401 ? 'Credentials were not accepted.' : 'We could not verify staff access. Check the connection and try again.'); }
    finally { setPending(false); }
  }
  return <main className="page-content signin-page"><header className="page-header"><p className="eyebrow">Staff workspace</p><h1 tabIndex={-1}>Sign in</h1><p>Use the existing staff credential. It remains only in this browser tab while signed in.</p></header><form className="card" onSubmit={submit} noValidate><Field label="Staff username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required /><Field label="Password" type="password" inputRef={passwordRef} autoComplete="current-password" required />{message && <ErrorSummary title="Sign-in could not continue">{message}</ErrorSummary>}<Button pending={pending} type="submit">Sign in</Button></form></main>;
}
