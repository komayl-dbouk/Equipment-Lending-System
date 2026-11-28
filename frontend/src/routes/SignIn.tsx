import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { auth } from '../shared/api/auth';
import { apiGet, equipmentList, ApiFailure } from '../shared/api/client';
import { cache } from '../shared/api/cache';
import { Button } from '../shared/ui/Button';
import { ErrorSummary } from '../shared/ui/Feedback';
import { Field } from '../shared/ui/Field';

function safeDestination(value: unknown): string {
  return typeof value === 'string' && /^\/(overview|equipment|students|loans)([?]|$)/.test(value) && !value.includes('\\') ? value : '/overview';
}
export default function SignIn() {
  const navigate = useNavigate(), location = useLocation();
  const passwordRef = useRef<HTMLInputElement>(null), summaryRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef(false), ticketRef = useRef<number | null>(null), mounted = useRef(true);
  const [username, setUsername] = useState(''), [message, setMessage] = useState<string>(), [pending, setPending] = useState(false);
  useEffect(() => { mounted.current = true; return () => {
    mounted.current = false;
    if (pendingRef.current && ticketRef.current === auth.generation()) auth.clear();
  }; }, []);
  useEffect(() => { if (message) summaryRef.current?.focus(); }, [message]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pendingRef.current) return;
    const password = passwordRef.current?.value ?? '';
    if (passwordRef.current) passwordRef.current.value = '';
    pendingRef.current = true;
    setMessage(undefined); setPending(true);
    try {
      const ticket = auth.begin(username, password); ticketRef.current = ticket;
      const inventory = await apiGet('/api/equipment', equipmentList);
      if (!mounted.current) return;
      auth.confirm(ticket);
      cache.set('equipment:list', inventory);
      pendingRef.current = false;
      navigate(safeDestination((location.state as { from?: unknown } | null)?.from), { replace: true });
    } catch (error) {
      if (!mounted.current) return;
      if (ticketRef.current === auth.generation()) auth.clear();
      setMessage(error instanceof ApiFailure ? error.detail.message : 'Check the credential format and try again.');
    } finally {
      pendingRef.current = false;
      if (mounted.current) setPending(false);
    }
  }
  return <main className="page-content signin-page"><header className="page-header"><p className="eyebrow">Staff workspace</p><h1 tabIndex={-1}>Sign in</h1><p>Use the existing staff credential. It remains only in this browser tab while signed in.</p></header><form className="card" onSubmit={submit} noValidate><Field label="Staff username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required /><Field label="Password" type="password" inputRef={passwordRef} autoComplete="current-password" required />{message && <div ref={summaryRef} tabIndex={-1}><ErrorSummary title="Sign-in could not continue">{message}</ErrorSummary></div>}<Button pending={pending} type="submit">Sign in</Button></form></main>;
}
