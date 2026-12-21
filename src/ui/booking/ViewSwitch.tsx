import type { View } from './use-schedule-url';

const VIEWS: { view: View; label: string }[] = [
  { view: 'day', label: 'День' },
  { view: 'week', label: 'Неделя' },
];

interface ViewSwitchProps {
  view: View;
  onChange: (view: View) => void;
}

export function ViewSwitch({ view: current, onChange }: ViewSwitchProps) {
  return (
    <div
      role="group"
      aria-label="Вид расписания"
      className="flex w-full rounded-full border border-edge bg-surface sm:w-auto"
    >
      {VIEWS.map(({ view, label }) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === current}
          onClick={() => onChange(view)}
          className={`-m-px min-h-control flex-1 cursor-pointer rounded-full px-5 font-medium max-sm:px-2 transition-colors ${
            view === current ? 'bg-accent text-on-accent' : 'hover:bg-tint hover:text-accent'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
