import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; children: ReactNode };
export function Button({ pending = false, disabled, children, className = '', ...props }: Props) {
  return <button {...props} disabled={disabled || pending} className={`button ${className}`} aria-busy={pending || undefined}>
    {pending ? 'Working…' : children}
  </button>;
}

export function IconButton({ label, children = '•', pending = false, disabled, className = '', ...props }: Omit<Props, 'children'> & { label: string; children?: ReactNode }) {
  return <button {...props} disabled={disabled || pending} aria-busy={pending || undefined} className={`icon-button ${className}`} aria-label={label} title={label}>{children}</button>;
}
