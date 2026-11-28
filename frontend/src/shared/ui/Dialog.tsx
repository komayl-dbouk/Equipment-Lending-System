import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export function Dialog({ open, title, children, onClose }: { open: boolean; title: string; children: ReactNode; onClose: () => void }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null); const openerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const dialog = dialogRef.current; if (!dialog) return;
    if (open && !dialog.open) { openerRef.current = document.activeElement as HTMLElement; dialog.showModal(); dialog.querySelector<HTMLElement>('h2')?.focus(); }
    if (!open && dialog.open) { dialog.close(); openerRef.current?.focus(); }
  }, [open]);
  useEffect(() => {
    const dialog = dialogRef.current; if (!dialog) return;
    const close = (event: Event) => { event.preventDefault(); onClose(); };
    const trap = (event: KeyboardEvent) => { if (event.key !== 'Tab') return; const nodes = [...dialog.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(n => !n.hasAttribute('disabled')); if (!nodes.length) return; const first = nodes[0], last = nodes[nodes.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } };
    dialog.addEventListener('cancel', close); dialog.addEventListener('keydown', trap); return () => { dialog.removeEventListener('cancel', close); dialog.removeEventListener('keydown', trap); };
  }, [onClose]);
  return <dialog ref={dialogRef} className="dialog" aria-labelledby={titleId}><h2 id={titleId} tabIndex={-1}>{title}</h2><div>{children}</div><button className="button" onClick={onClose}>Close</button></dialog>;
}
