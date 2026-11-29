import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { apiGet, apiMutate, ApiFailure } from '../../shared/api/client';
import { cache } from '../../shared/api/cache';
import { equipment, equipmentList, loanList, noContent, type Equipment as Item } from '../../shared/api/contracts';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/DataDisplay';
import { Dialog } from '../../shared/ui/Dialog';
import { ErrorSummary, LiveNotice, StatusBadge } from '../../shared/ui/Feedback';
import { Field } from '../../shared/ui/Field';
import { EmptyState, LoadingState } from '../../shared/ui/StatePanel';
import './equipment.css';

type Draft = { inventoryCode: string; name: string; category: string; description: string };
type Editor = { item: Item | null; draft: Draft; errors: Partial<Record<keyof Draft, string>>; message: string; uncertain: boolean };
type Deleting = { item: Item; history: 'loading' | 'none' | 'protected' | 'unknown'; message: string; uncertain: boolean };
const blank = (): Draft => ({ inventoryCode: '', name: '', category: '', description: '' });
const PAGE_SIZE = 12;
const message = (error: unknown) => error instanceof ApiFailure ? error.detail.message : 'The request could not be completed.';
const canceled = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

export function validateDraft(draft: Draft): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {};
  for (const [key, max] of [['inventoryCode', 50], ['name', 120], ['category', 60], ['description', 1000]] as const) {
    const value = draft[key];
    if (value.length > max) errors[key] = `Use at most ${max} characters before trimming.`;
    else if (value.includes('\0')) errors[key] = 'Remove the unsupported character.';
    else if (key !== 'description' && !value) errors[key] = 'This field is required.';
  }
  return errors;
}

function Illustration({ category }: { category: string }) {
  const kind = /camera|photo/i.test(category) ? 'Camera' : /laptop|computer/i.test(category) ? 'Computer' : /audio|microphone/i.test(category) ? 'Audio' : 'Equipment';
  return <svg viewBox="0 0 128 96" role="img" aria-label={`${kind} category illustration, not an item photograph`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'Camera' ? <><rect x="18" y="28" width="92" height="54" rx="9" /><path d="M37 28l8-12h36l8 12" /><circle cx="64" cy="55" r="17" /></> :
      kind === 'Computer' ? <><rect x="19" y="12" width="90" height="61" rx="5" /><path d="M10 82h108l-8 7H18z" /></> :
      kind === 'Audio' ? <><rect x="48" y="11" width="32" height="52" rx="16" /><path d="M36 49a28 28 0 0056 0M64 77v13M45 90h38" /></> :
      <><rect x="22" y="27" width="84" height="59" rx="5" /><path d="M22 45l42 18 42-18M64 63v23M39 27l25-13 25 13" /></>}
  </svg>;
}

export default function EquipmentWorkspace() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [readError, setReadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [params, setParams] = useSearchParams();
  const availability = params.get('available') === 'true' ? 'available' : params.get('available') === 'false' ? 'on-loan' : 'all';
  function setAvailability(value: 'all' | 'available' | 'on-loan') {
    setParams(previous => { const next = new URLSearchParams(previous); if (value === 'all') next.delete('available'); else next.set('available', String(value === 'available')); return next; });
  }
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const mounted = useRef(true), readId = useRef(0), pendingRef = useRef(false);
  const summary = useRef<HTMLDivElement>(null), readController = useRef<AbortController | null>(null);

  const load = useCallback(async (force = false): Promise<boolean> => {
    const ticket = ++readId.current;
    readController.current?.abort();
    const request = new AbortController(); readController.current = request;
    setLoading(true); setReadError('');
    try {
      const result = await apiGet('/api/equipment', equipmentList, { signal: request.signal, queryKey: 'equipment:workspace', cacheKey: force ? undefined : 'equipment:list' });
      if (mounted.current && ticket === readId.current) { cache.set('equipment:list', result); setItems(result); return true; }
    } catch (error) {
      if (mounted.current && ticket === readId.current && !canceled(error)) { setItems(null); setReadError(message(error)); }
    } finally { if (mounted.current && ticket === readId.current) setLoading(false); }
    return false;
  }, []);
  useEffect(() => {
    mounted.current = true; void load();
    const onFocus = () => { if (cache.get('equipment:list') === undefined && !pendingRef.current) void load(); };
    const unsubscribe = cache.subscribeInvalidation(() => { if (!pendingRef.current) void load(true); });
    window.addEventListener('focus', onFocus);
    return () => { mounted.current = false; readId.current++; readController.current?.abort(); unsubscribe(); window.removeEventListener('focus', onFocus); };
  }, [load]);
  useEffect(() => {
    if (pending) return;
    if (editor?.message) {
      const field = (Object.keys(editor.errors) as (keyof Draft)[]).find(key => editor.errors[key]);
      if (field) focusField(field); else summary.current?.focus();
    } else if (deleting?.message) summary.current?.focus();
  }, [editor?.message, editor?.errors, deleting?.message, pending]);

  const categories = useMemo(() => [...new Set((items ?? []).map(item => item.category))].sort((a, b) => a.localeCompare(b, 'en')), [items]);
  const filtered = useMemo(() => (items ?? []).filter(item => {
    const term = search.trim().toLocaleLowerCase('en');
    return (!params.get('equipmentId') || item.id === params.get('equipmentId')) && (!term || `${item.name} ${item.inventoryCode} ${item.category}`.toLocaleLowerCase('en').includes(term)) &&
      (!category || item.category === category) && (availability === 'all' || item.available === (availability === 'available'));
  }).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.inventoryCode.localeCompare(b.inventoryCode, 'en') || (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0)), [items, search, category, availability, params]);
  const pageCount = Math.ceil(filtered.length / PAGE_SIZE), currentPage = Math.min(page, Math.max(0, pageCount - 1));
  const changeFilter = (change: () => void) => { change(); setPage(0); };
  function openEditor(item: Item | null) {
    setNotice('');
    setEditor({ item, draft: item ? { inventoryCode: item.inventoryCode, name: item.name, category: item.category, description: item.description ?? '' } : blank(), errors: {}, message: '', uncertain: false });
  }
  function changeDraft(key: keyof Draft, value: string) {
    setEditor(previous => previous && ({ ...previous, draft: { ...previous.draft, [key]: value }, errors: { ...previous.errors, [key]: undefined }, message: '' }));
  }
  function focusField(key: keyof Draft) { requestAnimationFrame(() => document.getElementById(`equipment-${key}`)?.focus()); }
  function restoreHeadingIfFocusLost() { requestAnimationFrame(() => { if (document.activeElement === document.body) document.getElementById('equipment-page-heading')?.focus(); }); }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || pendingRef.current || editor.uncertain) return;
    const errors = validateDraft(editor.draft);
    if (Object.keys(errors).length) { setEditor({ ...editor, errors, message: 'Check the highlighted fields.' }); focusField(Object.keys(errors)[0] as keyof Draft); return; }
    pendingRef.current = true; setPending(true); setEditor({ ...editor, errors: {}, message: '' });
    try {
      const payload = { ...editor.draft, description: editor.draft.description === '' ? null : editor.draft.description };
      const saved = await apiMutate(editor.item ? 'PUT' : 'POST', editor.item ? `/api/equipment/${editor.item.id}` : '/api/equipment', payload, equipment,
        { mutationKey: editor.item ? `equipment:update:${editor.item.id}` : 'equipment:create', invalidate: ['equipment:', 'overview:'], expectedStatus: editor.item ? 200 : 201 });
      if (!mounted.current) return;
      if (editor.item && saved.id !== editor.item.id) throw new Error('Unexpected equipment identity');
      setEditor(null);
      if (await load(true) && mounted.current) setNotice(`${saved.name} ${editor.item ? 'updated' : 'added'} in the refreshed inventory.`);
      restoreHeadingIfFocusLost();
    } catch (error) {
      if (!mounted.current) return;
      const detail = error instanceof ApiFailure ? error.detail : null;
      const fieldErrors = { ...(detail?.fieldErrors ?? {}) } as Partial<Record<keyof Draft, string>>;
      if (detail?.code === 'DUPLICATE_INVENTORY_CODE') fieldErrors.inventoryCode = message(error);
      const field = Object.keys(fieldErrors)[0] as keyof Draft | undefined;
      setEditor(previous => previous && ({ ...previous, uncertain: !detail || detail.code === 'WRITE_OUTCOME_UNKNOWN', message: !detail ? 'We could not confirm the result. Check the latest inventory before another attempt.' : message(error), errors: fieldErrors }));
      if (field) focusField(field);
      if (detail?.code === 'EQUIPMENT_NOT_FOUND') void load(true);
    } finally { pendingRef.current = false; if (mounted.current) setPending(false); }
  }
  async function checkHistory(item: Item) {
    setDeleting({ item, history: 'loading', message: '', uncertain: false });
    try {
      const history = await apiGet(`/api/loans?equipmentId=${item.id}`, loanList, { queryKey: 'equipment:selected-history' });
      if (mounted.current) setDeleting(current => current?.item.id === item.id ? { ...current, history: history.length ? 'protected' : 'none' } : current);
    } catch (error) {
      if (mounted.current && !canceled(error)) setDeleting(current => current?.item.id === item.id ? { ...current, history: 'unknown', message: message(error) } : current);
    }
  }
  async function remove() {
    if (!deleting || deleting.history !== 'none' || deleting.uncertain || pendingRef.current) return;
    pendingRef.current = true; setPending(true);
    const item = deleting.item;
    try {
      await apiMutate('DELETE', `/api/equipment/${item.id}`, undefined, noContent, { mutationKey: `equipment:delete:${item.id}`, invalidate: ['equipment:', 'overview:'], expectedStatus: 204 });
      if (!mounted.current) return;
      setDeleting(null);
      if (await load(true) && mounted.current) setNotice(`${item.name} was deleted. Lending history was not changed.`);
      requestAnimationFrame(() => document.getElementById('equipment-page-heading')?.focus());
    } catch (error) {
      if (!mounted.current) return;
      const code = error instanceof ApiFailure ? error.detail.code : '';
      setDeleting(current => current?.item.id === item.id ? { ...current, history: code === 'EQUIPMENT_HAS_HISTORY' ? 'protected' : current.history,
        uncertain: code === 'WRITE_OUTCOME_UNKNOWN', message: message(error) } : current);
      if (code === 'EQUIPMENT_HAS_HISTORY' || code === 'EQUIPMENT_NOT_FOUND') void load(true);
    } finally { pendingRef.current = false; if (mounted.current) setPending(false); }
  }

  return <><header className="page-header"><p className="eyebrow">Equipment desk</p><h1 id="equipment-page-heading" tabIndex={-1}>Equipment</h1><p>Find and maintain items staff lend to students. Availability reflects current loans; it is not a reservation.</p></header>
    <div className="equipment-heading"><div><h2>Inventory catalogue</h2><p className="muted">Category illustrations are not photographs of individual items.</p></div><div className="equipment-heading-actions"><button className="equipment-secondary" onClick={() => void load(true)}>Refresh inventory</button><Button onClick={() => openEditor(null)}>Add equipment</Button></div></div>
    {notice && <LiveNotice>{notice}</LiveNotice>}
    {params.has('equipmentId') && <p className="equipment-scope">Showing the item selected from lending history. <button className="loan-text-button" onClick={() => setParams(previous => { const next = new URLSearchParams(previous); next.delete('equipmentId'); return next; })}>Show all equipment</button></p>}
    {loading && !items ? <LoadingState label="Loading inventory" /> : readError ? <section className="state-panel" role="alert"><h2>Inventory unavailable</h2><p>{readError} No complete inventory can be shown.</p><Button onClick={() => void load(true)}>Try again</Button></section> : items && <>
      <div className="equipment-filters"><label>Search loaded equipment<input type="search" value={search} onChange={event => changeFilter(() => setSearch(event.target.value))} placeholder="Name, code or category" /></label>
        <label>Category<select value={category} onChange={event => changeFilter(() => setCategory(event.target.value))}><option value="">All categories</option>{categories.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Availability<select value={availability} onChange={event => changeFilter(() => setAvailability(event.target.value as typeof availability))}><option value="all">All statuses</option><option value="available">Available</option><option value="on-loan">On loan</option></select></label>
        <p className="equipment-scope">{filtered.length} of {items.length} loaded items · Search, filters and pages use the complete loaded snapshot, not server search.</p>
      </div>
      {!items.length ? <EmptyState title="No equipment yet">Add the first item to start the catalogue.</EmptyState> : !filtered.length ? <EmptyState title="No matching equipment">Change or clear the search and filters.</EmptyState> : <><div className="equipment-grid" aria-label="Equipment catalogue">{filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map(item => <Card key={item.id}><article className="equipment-item"><div className="equipment-illustration"><Illustration category={item.category} /></div><div className="equipment-details"><StatusBadge tone={item.available ? 'neutral' : 'overdue'}>{item.available ? '✓ Available' : '● On loan'}</StatusBadge><p className="equipment-category">{item.category}</p><h2>{item.name}</h2><p className="equipment-code">{item.inventoryCode}</p>{item.description && <p className="equipment-description">{item.description}</p>}<div className="equipment-actions"><Button onClick={() => openEditor(item)}>Edit details</Button><button className="equipment-secondary" onClick={() => void checkHistory(item)}>Delete item</button></div></div></article></Card>)}</div><nav className="equipment-pages" aria-label="Equipment pages"><Button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button><span>Page {currentPage + 1} of {pageCount}</span><Button disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button></nav></>}
    </>}
    <Dialog open={editor !== null} title={editor?.item ? `Edit ${editor.item.name}` : 'Add equipment'} onClose={() => { if (!pending) setEditor(null); }}>
      {editor && <form onSubmit={save} noValidate><p>The server decides the final normalized values.</p>{editor.message && <div ref={summary} tabIndex={-1}><ErrorSummary><p>{editor.message}</p>{Object.keys(editor.errors).length > 0 && <ul>{Object.entries(editor.errors).map(([key, value]) => <li key={key}><a href={`#equipment-${key}`}>{key === 'inventoryCode' ? 'Inventory code' : key === 'name' ? 'Name' : key === 'category' ? 'Category' : 'Description'}: {value}</a></li>)}</ul>}</ErrorSummary></div>}
        <Field id="equipment-inventoryCode" label="Inventory code" disabled={pending || editor.uncertain} value={editor.draft.inventoryCode} onChange={event => changeDraft('inventoryCode', event.target.value)} error={editor.errors.inventoryCode} required />
        <Field id="equipment-name" label="Name" disabled={pending || editor.uncertain} value={editor.draft.name} onChange={event => changeDraft('name', event.target.value)} error={editor.errors.name} required />
        <Field id="equipment-category" label="Category" disabled={pending || editor.uncertain} value={editor.draft.category} onChange={event => changeDraft('category', event.target.value)} error={editor.errors.category} required />
        <label className="equipment-description-field" htmlFor="equipment-description">Description <span>(optional; empty stores no description)</span><textarea id="equipment-description" disabled={pending || editor.uncertain} value={editor.draft.description} onChange={event => changeDraft('description', event.target.value)} aria-invalid={Boolean(editor.errors.description)} aria-describedby={editor.errors.description ? 'equipment-description-error' : undefined} />{editor.errors.description && <span id="equipment-description-error" className="field-error">{editor.errors.description}</span>}</label>
        {editor.uncertain && <Button type="button" onClick={() => void load(true)}>Check latest inventory before any new attempt</Button>}
        <div className="equipment-dialog-actions"><Button type="submit" pending={pending} disabled={editor.uncertain}>{editor.item ? 'Save changes' : 'Add item'}</Button></div>
      </form>}
    </Dialog>
    <Dialog open={deleting !== null} title={deleting ? `Delete ${deleting.item.name}?` : 'Delete equipment'} onClose={() => { if (!pending) setDeleting(null); }}>
      {deleting && <><p>Inventory code: <strong>{deleting.item.inventoryCode}</strong>. Deletion is permanent and has no undo. Any active or returned loan history protects this item.</p>
        {deleting.history === 'loading' && <p role="status">Checking this item’s lending history…</p>}
        {deleting.history === 'protected' && <p role="status">This item has lending history and cannot be deleted.</p>}
        {deleting.history === 'unknown' && <p role="status">History could not be verified. Deletion is unavailable until it can be checked.</p>}
        {deleting.message && <div ref={summary} tabIndex={-1}><ErrorSummary>{deleting.message}</ErrorSummary></div>}
        {deleting.history === 'unknown' && <Button onClick={() => void checkHistory(deleting.item)}>Retry history check</Button>}
        {deleting.uncertain && <Button onClick={() => void load(true)}>Check latest inventory</Button>}
        <div className="equipment-dialog-actions"><Button pending={pending} disabled={deleting.history !== 'none' || deleting.uncertain} onClick={() => void remove()}>Confirm delete</Button></div>
      </>}
    </Dialog>
  </>;
}
