import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Loan, Equipment } from '../../shared/api/contracts';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field } from '../../shared/ui/Field';
import { LiveNotice, StatusBadge } from '../../shared/ui/Feedback';
import { borrowerSelection } from '../students/selection';
import { dateLabel } from '../overview/model';
import { BorrowForm } from './BorrowForm';
import { ReturnForm } from './ReturnForm';
import { useLoanDesk } from './useLoanDesk';
import './loans.css';

export default function LoanDesk() {
  const [params, setParams] = useSearchParams(), [query, setQuery] = useState(''), [sort, setSort] = useState('latest'), [page, setPage] = useState(0);
  const state = ['active', 'returned', 'overdue'].includes(params.get('state') ?? '') ? params.get('state')! : 'all';
  const studentId = params.get('studentId') ?? '', equipmentId = params.get('equipmentId') ?? '';
  const desk = useLoanDesk(studentId, equipmentId, state, query, sort, page);
  const selected = useSyncExternalStore(borrowerSelection.subscribe, borrowerSelection.snapshot, () => null);
  const [borrowDraft, setBorrowDraft] = useState(0), [borrowOpen, setBorrowOpen] = useState(false), [borrowBusy, setBorrowBusy] = useState(false), [borrowUnknown, setBorrowUnknown] = useState(false);
  const [returnDraft, setReturnDraft] = useState<Loan | null>(null), [returnOpen, setReturnOpen] = useState(false), [returnBusy, setReturnBusy] = useState(false), [returnUnknown, setReturnUnknown] = useState(false);
  const [notice, setNotice] = useState(''); const heading = useRef<HTMLHeadingElement>(null);
  function filter(key: string, value: string) { setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); return next; }); setPage(0); }
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (params.get('action') === 'borrow') { setBorrowDraft(value => value || 1); setBorrowOpen(true); } }, [params]);
  const names = new Map(desk.borrowers.data?.map(item => [item.id, item]));
  const equipment = new Map<string, Equipment>(desk.equipment.data?.map(item => [item.id, item]));
  const busy = borrowBusy || returnBusy;
  function closeBorrow() { if (!borrowBusy) { setBorrowOpen(false); if (params.has('action')) filter('action', ''); } }
  function savedBorrow(message: string) { setBorrowBusy(false); setBorrowUnknown(false); setNotice(message); setBorrowOpen(false); setBorrowDraft(0); if (params.has('action')) filter('action', ''); desk.refresh(); requestAnimationFrame(() => heading.current?.focus()); }
  function savedReturn(message: string) { setReturnBusy(false); setNotice(message); setReturnOpen(false); setReturnDraft(null); setReturnUnknown(false); desk.refresh(); requestAnimationFrame(() => heading.current?.focus()); }
  const unavailable = desk.issue || desk.loans.error || (state === 'overdue' ? desk.overdue.error : undefined) || (query.trim() ? desk.equipment.error : undefined);
  return <section className="loan-desk">
    <header className="loan-hero"><div><p className="eyebrow">THE LENDING DESK</p><h1 ref={heading} tabIndex={-1}>Every handover, taken care of.</h1><p>Make the next loan easy. Keep every return and follow-up clear.</p></div><Button disabled={busy || returnUnknown} onClick={() => { setBorrowDraft(value => value || 1); setBorrowOpen(true); }}>Borrow equipment</Button></header>
    {notice && <LiveNotice>{notice}</LiveNotice>}
    {borrowDraft > 0 && !borrowOpen && <p className="loan-draft"><strong>Your borrowing draft is kept.</strong> <Button disabled={busy} onClick={() => setBorrowOpen(true)}>Review borrowing draft</Button><Button className="loan-secondary" disabled={busy || borrowUnknown} onClick={() => { setBorrowDraft(0); heading.current?.focus(); }}>Discard borrowing draft</Button>{borrowUnknown && <span>Verify committed history before discarding this draft.</span>}</p>}
    {returnDraft && !returnOpen && <p className="loan-draft"><strong>{returnUnknown ? 'A return outcome needs verification.' : 'Your return details are kept.'}</strong> <Button disabled={busy} onClick={() => setReturnOpen(true)}>Review return draft</Button><Button className="loan-secondary" disabled={busy || returnUnknown} onClick={() => { setReturnDraft(null); heading.current?.focus(); }}>Discard return draft</Button></p>}
    <div className="loan-toolbar"><div className="loan-views" role="group" aria-label="History view">{[['all', 'All history'], ['active', 'Active loans'], ['overdue', 'Overdue'], ['returned', 'Returned']].map(([key, label]) => <button type="button" key={key} aria-pressed={state === key} onClick={() => filter('state', key)}>{label}</button>)}</div><Button className="loan-secondary" onClick={desk.refresh}>Refresh history</Button></div>
    <div className="loan-filters"><Field id="loan-search" label="Search loaded items, codes or dates" type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
      <label className="loan-select" htmlFor="loan-equipment-filter">Equipment filter<select id="loan-equipment-filter" value={equipmentId} onChange={event => filter('equipmentId', event.target.value)}><option value="">All equipment</option>{equipmentId && !equipment.has(equipmentId) && <option value={equipmentId}>Equipment reference unavailable</option>}{desk.equipment.data?.map(item => <option value={item.id} key={item.id}>{item.name} · {item.inventoryCode}</option>)}</select></label>
      <label className="loan-select" htmlFor="loan-sort">Sort history<select id="loan-sort" value={sort} onChange={event => setSort(event.target.value)}><option value="latest">Latest borrowing records</option><option value="due">Earliest due date</option></select></label>
    </div>
    <div className="loan-borrower-filter"><Link to="/students">Find a borrower</Link>{selected && <Button className="loan-secondary" onClick={() => filter('studentId', selected.id)}>History for {selected.name}</Button>}{studentId && <span>Borrower filter active <button className="loan-text-button" onClick={() => filter('studentId', '')}>Clear borrower filter</button></span>}{(studentId || equipmentId || desk.issue) && <button className="loan-text-button" onClick={() => { setParams({ state }); setQuery(''); setPage(0); }}>Clear all references</button>}</div>
    <p className="loan-scope">Borrower and equipment references are combined by the server. Status, item/date search, sorting and pages use the complete loaded history. Borrower labels are fetched once per visible page, up to 20 records.</p>
    {unavailable ? <section className="state-panel" role="alert"><h2>History unavailable</h2><p>{unavailable}</p><Button onClick={desk.refresh}>Retry history</Button></section> : desk.loans.loading || (state === 'overdue' && desk.overdue.loading) || (Boolean(query.trim()) && desk.equipment.loading) ? <section className="state-panel" role="status">Loading verified lending history…</section> : <>
      <p className="loan-count" role="status">{desk.filtered.length} matching records · {desk.loans.data?.length ?? 0} records in this server response</p>
      {!desk.filtered.length ? <section className="state-panel"><h2>{state === 'overdue' ? 'No overdue loans match' : 'No lending records match'}</h2><p>Change the filters, or start a borrowing when the desk is ready.</p></section> : <ul className="loan-history" aria-label="Lending history">{desk.visible.map(item => {
        const person = names.get(item.studentId), label = equipment.get(item.equipmentId)?.name ?? (desk.equipment.loading ? 'Loading equipment details…' : 'Equipment details unavailable');
        const status = item.returnDate !== null ? 'Returned' : desk.overdueIds.has(item.id) ? 'Overdue' : 'On loan';
        return <li key={item.id} className="loan-record"><div><p className="eyebrow">{equipment.get(item.equipmentId)?.category ?? 'Lending record'}</p><h2>{label}</h2><p>{person?.name ?? (desk.borrowers.loading ? 'Loading borrower details…' : 'Borrower details unavailable')}</p><p className="loan-dates">Borrowed <time dateTime={item.borrowingDate}>{dateLabel(item.borrowingDate)}</time> · Due <time dateTime={item.dueDate}>{dateLabel(item.dueDate)}</time>{item.returnDate && <> · Returned <time dateTime={item.returnDate}>{dateLabel(item.returnDate)}</time></>}</p><div className="loan-record-links"><Link to={`/equipment?equipmentId=${item.equipmentId}`}>Open equipment</Link>{person && <Link to="/students" onClick={() => borrowerSelection.select(person)}>Open borrower</Link>}<button className="loan-text-button" onClick={() => { setParams({ state: 'all', studentId: item.studentId, equipmentId: item.equipmentId }); setPage(0); }}>Matching history</button></div></div><div className="loan-record-actions"><StatusBadge tone={status === 'Overdue' ? 'overdue' : 'neutral'}>{status === 'Returned' ? '✓' : status === 'Overdue' ? '!' : '◷'} {status}</StatusBadge>{item.returnDate === null && <Button disabled={busy || returnUnknown || borrowDraft > 0} aria-label={`Return ${label}`} onClick={() => { setReturnDraft(item); setReturnOpen(true); }}>Record return</Button>}</div></li>;
      })}</ul>}
      {desk.filtered.length > 20 && <nav className="loan-pagination" aria-label="History pages"><Button disabled={!desk.currentPage} onClick={() => setPage(desk.currentPage - 1)}>Previous</Button><span>Page {desk.currentPage + 1} of {Math.ceil(desk.filtered.length / 20)}</span><Button disabled={(desk.currentPage + 1) * 20 >= desk.filtered.length} onClick={() => setPage(desk.currentPage + 1)}>Next</Button></nav>}
    </>}
    {(desk.equipment.error || desk.borrowers.error || desk.overdue.error) && !unavailable && <p role="status">Some reference or overdue details are unavailable. Valid history is preserved. <button className="loan-text-button" onClick={desk.refresh}>Retry related details</button></p>}
    <Dialog open={borrowOpen} title="Borrow equipment" onClose={closeBorrow}>{borrowDraft > 0 && <BorrowForm key={borrowDraft} onSaved={savedBorrow} onBusy={setBorrowBusy} onRecovery={setBorrowUnknown} />}</Dialog>
    <Dialog open={returnOpen} title="Record equipment return" onClose={() => { if (!returnBusy) setReturnOpen(false); }}>{returnDraft && <ReturnForm key={returnDraft.id} original={returnDraft} onSaved={savedReturn} onBusy={setReturnBusy} onRecovery={setReturnUnknown} />}</Dialog>
  </section>;
}
