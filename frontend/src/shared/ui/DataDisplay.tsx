import type { ReactNode } from 'react';
export function Card({ children }: { children: ReactNode }) { return <section className="card">{children}</section>; }
export function ResponsiveData({ children }: { children: ReactNode }) { return <div className="responsive-data">{children}</div>; }
