import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; children: ReactNode };
export function Button({ pending = false, disabled, children, className = '', ...props }: Props) {
  return <button {...props} disabled={disabled || pending} className={`button ${className}`} aria-busy={pending || undefined}>
    {pending ? 'Working…' : children}
  </button>;
}

export function IconButton({ label, children = '•', ...props }: Omit<Props, 'children'> & { label: string; children?: ReactNode }) {
  return <button {...props} className={`icon-button ${props.className ?? ''}`} aria-label={label} title={label}>{children}</button>;
}
