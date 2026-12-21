import type { ComponentProps } from 'react';

/** On/off control. Put it inside a label. */
export function Switch(props: Omit<ComponentProps<'input'>, 'type' | 'role' | 'className'>) {
  return (
    <input
      type="checkbox"
      role="switch"
      className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-edge bg-surface p-0.75 transition-colors before:block before:size-4 before:rounded-full before:bg-edge before:transition-transform hover:border-ink hover:before:bg-ink checked:border-accent checked:bg-accent checked:before:translate-x-5 checked:before:bg-on-accent checked:hover:border-accent-hover checked:hover:bg-accent-hover checked:hover:before:bg-on-accent disabled:cursor-default disabled:opacity-50 forced-colors:appearance-auto"
      {...props}
    />
  );
}
