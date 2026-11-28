import { useId } from 'react';
import type { InputHTMLAttributes, Ref } from 'react';

export function Field({ label, error, id: suppliedId, inputRef, 'aria-describedby': describedBy, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; inputRef?: Ref<HTMLInputElement> }) {
  const generatedId = useId(); const id = suppliedId ?? generatedId; const errorId = `${id}-error`;
  const description = [describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined;
  return <label className="field" htmlFor={id}><span>{label}</span><input {...input} ref={inputRef} id={id} aria-label={label} aria-invalid={Boolean(error)} aria-describedby={description} />
    {error && <span id={errorId} className="field-error">{error}</span>}</label>;
}
