import type { ComponentProps } from 'react';

export function Button({ className = '', ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-md border border-muted/60 bg-white font-medium hover:border-accent hover:text-accent disabled:cursor-default disabled:border-line disabled:text-muted ${className}`}
      {...props}
    />
  );
}
