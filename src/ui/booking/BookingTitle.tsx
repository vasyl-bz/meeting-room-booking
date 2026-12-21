import { useLayoutEffect, useRef, useState } from 'react';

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
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [lines, setLines] = useState(1);
  const [truncated, setTruncated] = useState(false);

  useLayoutEffect(() => {
    function measure() {
      const box = boxRef.current;
      const text = textRef.current;
      // The block grows with expanded text, so there is nothing to measure then.
      if (!box || !text || expanded) {
        return;
      }
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight) || box.clientHeight;
      const fitting = Math.max(1, Math.floor(box.clientHeight / lineHeight) || 1);
      setLines(fitting);
      setTruncated(text.scrollHeight > fitting * lineHeight + 1);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [title, expanded]);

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
