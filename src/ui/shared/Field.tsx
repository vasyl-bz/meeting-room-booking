import type { ReactNode } from 'react';

/** Look of text fields, date buttons and lists. */
export const controlClass =
  'min-h-control min-w-0 rounded-control border border-edge bg-surface px-3 transition-colors hover:border-accent disabled:border-line disabled:text-muted aria-invalid:border-2 aria-invalid:border-danger';

interface FieldProps {
  id: string;
  label: string;
  error: string | undefined;
  className?: string;
  children: ReactNode;
}

/** Label and error of a form control. Give the control errorProps(id, error). */
export function Field({ id, label, error, className = '', children }: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={errorId(id)} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Links the control to its error for screen readers. */
export function errorProps(id: string, error: string | undefined) {
  return error ? { 'aria-invalid': true, 'aria-describedby': errorId(id) } : {};
}

const errorId = (id: string) => `${id}-error`;
