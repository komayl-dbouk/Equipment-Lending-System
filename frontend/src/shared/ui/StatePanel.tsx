import type { ReactNode } from 'react';
import { Button } from './Button';

export function LoadingState({ label = 'Loading' }: { label?: string }) { return <section className="state-panel" aria-live="polite"><span className="spinner" aria-hidden="true" />{label}</section>; }
export function EmptyState({ title, children }: { title: string; children: ReactNode }) { return <section className="state-panel"><h2>{title}</h2><p>{children}</p></section>; }
export function ErrorState({ onRetry }: { onRetry?: () => void }) { return <section className="state-panel" role="alert"><h2>We could not prepare this view</h2><p>No records have been changed. You can try the view again.</p>{onRetry && <Button onClick={onRetry}>Try again</Button>}</section>; }
