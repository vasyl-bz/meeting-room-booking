import { useFittingLines } from './use-fitting-lines';

interface BookingTitleProps {
  title: string;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * Fills the rest of the booking block with as many whole lines as fit. Becomes a button
 * only when the text is cut off, to avoid extra Tab stops.
 */
export function BookingTitle({ title, expanded, onToggle }: BookingTitleProps) {
  const { boxRef, textRef, lines, truncated } = useFittingLines(title, !expanded);

  const text = (
    <span
      ref={textRef}
      style={expanded ? undefined : { WebkitLineClamp: lines }}
      className={`text-sm leading-[1.125rem] font-semibold wrap-anywhere ${expanded ? 'block' : 'line-clamp-1'}`}
    >
      {title}
    </span>
  );

  return (
    <div ref={boxRef} className="min-h-0 flex-1">
      {truncated ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="block w-full cursor-pointer rounded-xs text-left -outline-offset-2 hover:underline"
        >
          {text}
        </button>
      ) : (
        text
      )}
    </div>
  );
}
