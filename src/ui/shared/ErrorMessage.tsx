export function ErrorMessage({ children, className = '' }: { children: string; className?: string }) {
  return (
    <p
      role="alert"
      className={`rounded-md border-l-4 border-danger bg-danger-soft px-3 py-2 ${className}`}
    >
      {children}
    </p>
  );
}
