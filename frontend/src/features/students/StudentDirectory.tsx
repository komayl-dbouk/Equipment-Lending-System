import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiFailure } from '../../shared/api/client';
import { auth } from '../../shared/api/auth';
import { cache } from '../../shared/api/cache';
import type { Student } from '../../shared/api/contracts';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/DataDisplay';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { LiveNotice } from '../../shared/ui/Feedback';
import { EmptyState, LoadingState } from '../../shared/ui/StatePanel';
import { StudentEditor } from './StudentEditor';
import { borrowerSelection } from './selection';
import { countLabel, readStudent, useDirectory } from './queries';
import './students.css';

type Inspection = { status: 'loading' | 'ready' | 'error'; value?: Student; message?: string };
type EditorSpec = { key: number; initial: Student | null };
export default function StudentDirectory() {
  const [query, setQuery] = useState(''), [page, setPage] = useState(0), [size, setSize] = useState(20);
  const [pageDraft, setPageDraft] = useState('1'), [pageError, setPageError] = useState('');
  const directory = useDirectory(query, page, size);
  const selected = useSyncExternalStore(borrowerSelection.subscribe, borrowerSelection.snapshot, () => null);
  const [inspection, setInspection] = useState<Inspection | null>(null), [inspecting, setInspecting] = useState(false);
  const [editor, setEditor] = useState<EditorSpec | null>(null), [editorOpen, setEditorOpen] = useState(false);
  const [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false), [notice, setNotice] = useState('');
  const controller = useRef<AbortController | null>(null), inspectionSerial = useRef(0), editorSerial = useRef(0);
  const editorCompleted = useRef(false), heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLElement | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort(); }; }, []);
  useEffect(() => { setPageDraft(String(page + 1)); setPageError(''); }, [page]);
  function changeQuery(value: string) { setQuery(value); setPage(0); setPageDraft('1'); setPageError(''); }
  function closeEditor() {
    setEditorOpen(false);
    if (busy) setNotice('Saving is still in progress. The result will be shown here; no second save will be sent.');
    window.requestAnimationFrame(() => { if (!opener.current?.isConnected || opener.current.hasAttribute('disabled')) heading.current?.focus(); });
  }
  function register() {
    controller.current?.abort(); inspectionSerial.current++; setInspecting(false);
    if (inspection?.status === 'loading') setInspection(null);
    opener.current = document.activeElement as HTMLElement;
    if (!editor || editor.initial || editorCompleted.current) {
      setEditor({ key: ++editorSerial.current, initial: null }); editorCompleted.current = false;
    }
    setEditorOpen(true);
  }
  async function inspect(row: Student, purpose: 'view' | 'select' | 'edit') {
    if (busy || uncertain) return;
    controller.current?.abort();
    const request = new AbortController(), ticket = ++inspectionSerial.current, generation = auth.generation();
    controller.current = request; setInspecting(true); setInspection({ status: 'loading' });
    const trigger = document.activeElement as HTMLElement;
    try {
      const value = await readStudent(row.id, request.signal, 'students:inspection');
      if (!mounted.current || request.signal.aborted || ticket !== inspectionSerial.current || generation !== auth.generation()) return;
      setInspection({ status: 'ready', value });
      if (purpose === 'select') { borrowerSelection.select(value); setNotice('Borrower selected.'); }
      if (purpose === 'edit') {
        opener.current = trigger; editorCompleted.current = false;
        setEditor({ key: ++editorSerial.current, initial: value }); setEditorOpen(true);
      }
    } catch (error) {
      if (!mounted.current || request.signal.aborted || ticket !== inspectionSerial.current || generation !== auth.generation()) return;
      if (error instanceof ApiFailure && error.detail.status === 404) {
        if (borrowerSelection.snapshot()?.id === row.id) borrowerSelection.clear();
        cache.invalidate(['student:', 'students:']); directory.refresh();
      }
      setInspection({ status: 'error', message: error instanceof ApiFailure ? error.detail.message : 'Borrower details are unavailable. Try opening the record again.' });
    } finally { if (mounted.current && ticket === inspectionSerial.current && generation === auth.generation()) setInspecting(false); }
  }
  function saved(value: Student, verified: boolean) {
    controller.current?.abort(); inspectionSerial.current++; setInspecting(false);
    editorCompleted.current = true;
    if (!editor?.initial || borrowerSelection.snapshot()?.id === value.id) borrowerSelection.select(value);
    setInspection({ status: 'ready', value }); setUncertain(false); setEditorOpen(false);
    setNotice(verified ? 'Latest student record verified on the server.' : editor?.initial ? 'Student details saved. The directory shows current matches.' : 'Student registered and selected. The directory shows current matches.');
    directory.refresh();
    window.requestAnimationFrame(() => { if (!opener.current?.isConnected) heading.current?.focus(); });
  }
  function jump(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[1-9]\d*$/.test(pageDraft) || BigInt(pageDraft) > 10001n) { setPageError('Choose a page from 1 to 10,001.'); return; }
    setPage(Number(pageDraft) - 1); setPageError('');
  }
  const data = directory.state.data;
  const detail = inspection?.value;
  const failed = directory.state.error instanceof ApiFailure ? directory.state.error.detail : undefined;
  return <section className="students-workspace">
    <header className="page-header students-heading"><div><p className="eyebrow">Students</p>
      <h1 ref={heading} tabIndex={-1}>The people behind every loan.</h1>
      <p>Find a borrower, keep their details current and make the next handover easy.</p></div>
      <Button onClick={register} disabled={busy || uncertain}>Register student</Button></header>

    {selected && <section className="student-selection" aria-label="Selected borrower"><div><span className="student-avatar" aria-hidden="true">{selected.name.slice(0, 1).toUpperCase()}</span>
      <div><p className="eyebrow">Selected borrower</p><strong>{selected.name}</strong><p>{selected.email}</p></div></div>
      <Button type="button" className="student-secondary" onClick={() => { borrowerSelection.clear(); setNotice('Borrower selection cleared.'); }}>Clear selection</Button></section>}
    {notice && <LiveNotice>{notice}</LiveNotice>}
    {editor && !editorOpen && !editorCompleted.current && <div className="control-row"><Button type="button" className="student-secondary" onClick={() => { opener.current = document.activeElement as HTMLElement; setEditorOpen(true); }}>Review current draft</Button></div>}

    <div className="students-search"><Field id="student-search" label="Find a borrower by name or email" type="search" value={query}
      onChange={event => changeQuery(event.target.value)} autoComplete="off" error={directory.issue} aria-describedby="student-search-help" />
      <p id="student-search-help" className="student-help">Search the directory with at least two characters, or leave blank to browse. Up to 254 characters.</p></div>
    {directory.issue ? <section className="state-panel" role="status"><h2>Refine your search</h2><p>{directory.issue}</p></section> :
      directory.state.status === 'loading' ? <LoadingState label="Finding students…" /> :
      directory.state.status === 'error' ? <section className="state-panel" role="alert"><h2>{failed?.status === 401 || failed?.status === 403 ? 'Access required' : 'Directory unavailable'}</h2>
        <p>{failed?.message ?? 'We could not read the directory. Your search has been kept.'}</p><Button onClick={directory.refresh}>Try the read again</Button></section> : data && <>
        <p className="students-total" role="status">{countLabel(data.totalElements)} {query.trim() ? 'matching students' : 'students in the directory'} · Page {countLabel(String(data.page + 1))}{data.totalPages !== '0' && ` of ${countLabel(data.totalPages)}`}</p>
        {data.items.length ? <div className="student-table-wrap"><table className="student-table"><caption className="student-visually-hidden">Student directory, ordered by name then record order</caption>
          <thead><tr><th scope="col">Student</th><th scope="col">Actions</th></tr></thead><tbody>{data.items.map(row => <tr key={row.id}>
            <th scope="row"><div className="student-identity"><span className="student-avatar" aria-hidden="true">{row.name.slice(0, 1).toUpperCase()}</span><div>
              <button className="student-name" type="button" disabled={busy || uncertain} onClick={() => inspect(row, 'view')}>{row.name}</button><p>{row.email}</p></div></div></th>
            <td><div className="student-row-actions"><Button type="button" className="student-secondary" aria-label={`Edit ${row.name}`} disabled={busy || uncertain} onClick={() => inspect(row, 'edit')}>Edit</Button>
              <Button type="button" aria-label={`${selected?.id === row.id ? 'Selected' : 'Select borrower'} ${row.name}`} disabled={busy || uncertain} onClick={() => inspect(row, 'select')}>{selected?.id === row.id ? 'Selected' : 'Select borrower'}</Button></div></td>
          </tr>)}</tbody></table></div> :
          data.totalElements !== '0' ? <EmptyState title="This page has no students">There are matching records on other pages. <button type="button" className="student-text-action" onClick={() => setPage(0)}>Open the first page</button>.</EmptyState> :
            <EmptyState title={query.trim() ? 'No matching students' : 'No students yet'}>{query.trim() ? 'Try another name or email, or clear the search.' : 'Register the first student to start the directory.'}</EmptyState>}
        <div className="student-pagination"><div className="control-row"><Button type="button" className="student-secondary" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
          <Button type="button" className="student-secondary" disabled={page >= 10000 || BigInt(data.totalPages) <= BigInt(page + 1)} onClick={() => setPage(value => value + 1)}>Next</Button></div>
          <form onSubmit={jump} className="student-page-jump"><Field id="student-page" label="Page number" inputMode="numeric" value={pageDraft} onChange={event => setPageDraft(event.target.value)} error={pageError} /><Button type="submit" className="student-secondary">Go</Button></form>
          <label className="student-page-size" htmlFor="student-page-size">Students per page<select id="student-page-size" value={size} onChange={event => { setSize(Number(event.target.value)); setPage(0); }}>{[10, 20, 50].map(value => <option key={value}>{value}</option>)}</select></label></div>
        {BigInt(data.totalPages) > 10001n && <p>Only the first 10,001 pages can be opened. Refine the search to find another student.</p>}
      </>}

    {inspection && <div className="student-details">{inspection.status === 'loading' ? <LoadingState label="Reading borrower details…" /> :
      inspection.status === 'error' ? <section className="state-panel" role="alert"><h2>Borrower details unavailable</h2><p>{inspection.message}</p><Button type="button" onClick={() => setInspection(null)}>Dismiss details</Button></section> : detail &&
        <Card><p className="eyebrow">Borrower details</p><h2>{detail.name}</h2><p>{detail.email}</p><div className="control-row">
          <Button type="button" disabled={busy || uncertain || inspecting} onClick={() => { borrowerSelection.select(detail); setNotice('Borrower selected.'); }}>Use this borrower</Button>
          <Button type="button" className="student-secondary" disabled={busy || uncertain} onClick={() => inspect(detail, 'edit')}>Edit details</Button>
          <Button type="button" className="student-secondary" onClick={() => setInspection(null)}>Dismiss details</Button></div></Card>}</div>}

    <Dialog open={editorOpen} title={editor?.initial ? 'Edit student' : 'Register student'} onClose={closeEditor}>
      {editor && <StudentEditor key={editor.key} initial={editor.initial} open={editorOpen} onSaved={saved} onBusy={setBusy}
        onRecovery={unknown => { setUncertain(unknown); setNotice(unknown ? 'The write result is unconfirmed. Review the current draft to verify the latest record.' : 'Your draft has been kept for review.'); }} />}
    </Dialog>
  </section>;
}
