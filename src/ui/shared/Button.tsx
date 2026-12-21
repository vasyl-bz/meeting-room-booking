import type { ComponentProps } from 'react';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger';
}

const variants = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  danger: 'bg-danger text-on-danger hover:bg-danger-hover',
  secondary: 'text-ink hover:bg-tint hover:text-accent',
};

/** Use aria-disabled for a button that is busy: a disabled one would lose the focus. */
export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-control cursor-pointer rounded-full font-medium transition-colors ${variants[variant]} disabled:cursor-default disabled:bg-line disabled:text-muted aria-disabled:cursor-default aria-disabled:bg-line aria-disabled:text-muted ${className}`}
      {...props}
    />
  );
}
