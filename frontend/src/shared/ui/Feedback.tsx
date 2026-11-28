import type { ReactNode } from 'react';

export function ErrorSummary({ title = 'Please correct the following', children }: { title?: string; children: ReactNode }) {
  return <section className="error-summary" role="alert" tabIndex={-1}><strong>{title}</strong><div>{children}</div></section>;
}
export function StatusBadge({ tone = 'neutral', children }: { tone?: 'neutral' | 'overdue' | 'danger'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function LiveNotice({ children }: { children: ReactNode }) { return <p className="live-notice" role="status" aria-live="polite">{children}</p>; }
