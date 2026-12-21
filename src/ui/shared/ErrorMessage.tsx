import type { ReactNode } from 'react';
import { WarningIcon } from './icons';

interface ErrorMessageProps {
  children: ReactNode;
  className?: string;
}

/** Error box. The icon marks it as an error without relying on color. */
export function ErrorMessage({ children, className = '' }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className={`flex gap-2.5 rounded-control bg-danger-soft px-4 py-3 ${className}`}
    >
      <span className="mt-1 text-danger">
        <WarningIcon />
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
