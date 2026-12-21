import type { ReactNode } from 'react';

export const controlClass =
  'min-h-11 w-full min-w-0 rounded-md border border-muted/60 bg-white px-3 hover:border-accent aria-invalid:border-2 aria-invalid:border-danger';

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
