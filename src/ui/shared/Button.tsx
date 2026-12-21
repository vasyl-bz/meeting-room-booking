import type { ComponentProps } from 'react';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger';
}

const variants = {
  primary:
    'border-accent bg-accent text-white hover:bg-ink aria-disabled:bg-muted disabled:border-line disabled:bg-surface disabled:text-muted',
  danger: 'border-danger bg-danger text-white hover:bg-ink aria-disabled:bg-muted',
  secondary:
    'border-muted/60 bg-white hover:border-accent hover:text-accent disabled:border-line disabled:text-muted',
};

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-md border font-medium disabled:cursor-default ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
