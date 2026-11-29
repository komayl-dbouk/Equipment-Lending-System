import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { Loan } from '../../shared/api/contracts';
import { availableCount, activeCount, dateLabel } from './model';
import { useOverview, type Remote } from './useOverview';
import './overview.css';

function Symbol({ kind }: { kind: 'box' | 'loan' | 'alert' | 'people' }) {
  const shapes = { box: <><path d="m12 2 9 5v10l-9 5-9-5V7Z"/><path d="m3 7 9 5 9-5M12 12v10M8 4l9 5"/></>, loan: <><rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2h6v4H9zM9 11h6M9 16h4"/></>, alert: <><path d="m12 3 10 18H2Z"/><path d="M12 9v5M12 17v1"/></>, people: <><circle cx="9" cy="7" r="4"/><path d="M2 22v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8M19 15a5 5 0 0 1 3 4v3"/></> };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[kind]}</svg>;
}
function Updated({ source }: { source: Remote<unknown> }) {
  if (source.refreshing) return <span className="ov-freshness">Refreshing…</span>;
  return source.updated ? <span className="ov-freshness">Updated {new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(source.updated)} Beirut time</span> : null;
}
function Metric<T>({ label, source, count, note, to, kind, refresh }: { label: string; source: Remote<T>; count: (data: T) => number; note: string; to: string; kind: 'box' | 'loan' | 'alert'; refresh: () => void }) {
  const value = source.data === undefined ? undefined : count(source.data);
  return <section className={`ov-metric ${kind === 'alert' ? 'ov-attention' : ''}`} aria-label={label} aria-busy={source.status === 'loading' || source.refreshing}>
    <div className="ov-metric-top"><h2>{label}</h2><span className="ov-symbol"><Symbol kind={kind}/></span></div>
    {source.status === 'error' ? <div className="ov-metric-error"><strong>Unavailable</strong><p>{source.message}</p><button type="button" className="ov-text-button" onClick={refresh}>Retry {label.toLowerCase()}</button></div> : value === undefined ? <div className="ov-count-skeleton" role="status">Loading {label.toLowerCase()}…</div> : <><p className="ov-value" role="status" aria-live="polite" aria-label={`${label}: ${value}`} key={value}>{value}</p><p className="ov-metric-note">{note}</p><Link to={to} className="ov-text-link">{kind === 'box' ? 'Browse available equipment' : kind === 'loan' ? 'View active loans' : 'View overdue loans'}</Link></>}
    <Updated source={source}/>
  </section>;
}
export default function Overview() {
  const data = useOverview();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const itemNames = new Map(data.equipment.data?.map(item => [item.id, item.name]));
  const names = new Map(data.borrowers.data?.map(student => [student.id, student.name]));
  const overdueIds = new Set(data.overdue.data?.map(loan => loan.id));
  const borrower = (loan: Loan) => names.get(loan.studentId) ?? (data.borrowers.status === 'loading' ? 'Loading borrower details…' : 'Borrower details unavailable');
  function rows(items: Loan[], followUp: boolean) {
    return <ul className="ov-loan-list">{items.map(loan => {
      const status = loan.returnDate !== null ? 'Returned' : overdueIds.has(loan.id) || followUp ? 'Overdue' : 'On loan';
      const filter = new URLSearchParams({ state: followUp ? 'overdue' : 'all', equipmentId: loan.equipmentId, studentId: loan.studentId });
      return <li className="ov-loan-row" key={loan.id}><span className="ov-row-symbol"><Symbol kind="loan"/></span><div className="ov-loan-copy"><h3>{itemNames.get(loan.equipmentId) ?? 'Equipment details unavailable'}</h3><p>{borrower(loan)}</p><p className="ov-dates">Borrowed <time dateTime={loan.borrowingDate}>{dateLabel(loan.borrowingDate)}</time> · Due <time dateTime={loan.dueDate}>{dateLabel(loan.dueDate)}</time>{loan.returnDate && <> · Returned <time dateTime={loan.returnDate}>{dateLabel(loan.returnDate)}</time></>}</p></div><div className="ov-row-actions"><span className={`ov-status ov-status-${status.toLowerCase().replace(' ', '-')}`}><span aria-hidden="true">{status === 'Overdue' ? '!' : status === 'Returned' ? '\u2713' : '\u25f7'}</span> {status}</span><Link to={`/loans?${filter}`}>{followUp ? 'Review loan' : 'View history'}</Link></div></li>;
    })}</ul>;
  }
  function listSection(source: Remote<Loan[]>, items: Loan[], followUp: boolean) {
    if (source.status === 'error') return <div className="ov-section-state" role="status"><h3>{followUp ? 'Follow-up information unavailable' : 'Lending history unavailable'}</h3><p>{source.message}</p><button type="button" className="button" onClick={data.refresh}>Try again</button></div>;
    if (source.data === undefined) return <div className="ov-section-state" role="status">Loading {followUp ? 'overdue loans' : 'recent loans'}…</div>;
    if (!items.length) return <div className="ov-section-state"><span className="ov-empty-symbol" aria-hidden="true">{followUp ? '\u2713' : '\u25a1'}</span><h3>{followUp ? 'No overdue loans' : 'No lending history yet'}</h3><p>{followUp ? 'There are no loans on the current overdue list.' : 'Borrowing records will appear here after the first loan.'}</p></div>;
    return rows(items, followUp);
  }
  return <div className="ov-page"><header className="ov-hero"><div><p className="eyebrow">YOUR CAMPUS, CONNECTED</p><h1 ref={heading} tabIndex={-1}>Keep good things moving.</h1><p className="ov-intro">A clear view of what’s available, who’s borrowing and what needs your attention.</p></div><div className="ov-primary-action"><Link className="button link-button" to="/loans?action=borrow">Borrow equipment</Link><p>Choose a borrower and available item, then review the handover.</p></div></header>
    <div className="ov-toolbar"><p>Each panel shows its latest complete result. Refresh to check for updates.</p><button type="button" className="ov-refresh" onClick={data.refresh}>Refresh overview</button></div>
    <div className="ov-metrics"><Metric label="Available now" source={data.equipment} count={availableCount} note={data.equipment.data ? `of ${data.equipment.data.length} items in your inventory` : ''} to="/equipment?available=true" kind="box" refresh={data.refresh}/><Metric label="Out on loan" source={data.loans} count={activeCount} note="equipment currently in borrowers’ hands" to="/loans?state=active" kind="loan" refresh={data.refresh}/><Metric label="Needs a follow-up" source={data.overdue} count={items => items.length} note="active loans past their due date" to="/loans?state=overdue" kind="alert" refresh={data.refresh}/></div>
    {data.equipment.status === 'ready' && data.equipment.data?.length === 0 && <section className="ov-inventory-empty"><Symbol kind="box"/><div><h2>Your equipment desk starts here.</h2><p>There is no equipment in the current inventory. Open Equipment to manage your first items.</p></div><Link className="button link-button" to="/equipment">Open equipment</Link></section>}
    <div className="ov-workspace"><section className="ov-panel" aria-label="Recent loans" aria-busy={data.loans.refreshing}><header className="ov-panel-heading"><div><h2>Recent loans</h2><p>Latest borrowing records. Returned items stay in history.</p></div><Link to="/loans?state=all">View all history</Link></header>{listSection(data.loans, data.recent, false)}<footer className="ov-panel-footer"><Updated source={data.loans}/></footer></section>
    <aside className="ov-side"><section className="ov-panel ov-follow-up" aria-label="Overdue follow-up" aria-busy={data.overdue.refreshing}><header className="ov-panel-heading"><div><h2>Overdue follow-up</h2><p>Oldest due dates first.</p></div><Symbol kind="alert"/></header>{listSection(data.overdue, data.followUp, true)}<footer className="ov-panel-footer"><Link to="/loans?state=overdue">Open overdue desk</Link><Updated source={data.overdue}/></footer></section><section className="ov-next"><Symbol kind="people"/><h2>Ready for their next great idea.</h2><p>Find the right equipment and keep borrower details close at hand.</p><Link to="/students" className="button link-button">Find a borrower</Link></section></aside></div>
    {data.borrowers.status === 'error' && (data.recent.length > 0 || data.followUp.length > 0) && <p className="ov-reference-warning" role="status">Borrower names could not be loaded. Loan dates and statuses remain available. <button type="button" className="ov-text-button" onClick={data.refresh}>Retry borrower details</button></p>}
    <p className="ov-footnote">Refreshes while this workspace is active, after changes and at the Beirut day boundary. Every handover keeps the linked workspaces in sync.</p>
  </div>;
}
