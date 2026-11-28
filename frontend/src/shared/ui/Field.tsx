import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';

export function Field({ label, error, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId(); const errorId = `${id}-error`;
  return <label className="field" htmlFor={id}><span>{label}</span><input id={id} {...input} aria-label={label} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />
    {error && <span id={errorId} className="field-error">{error}</span>}</label>;
}
