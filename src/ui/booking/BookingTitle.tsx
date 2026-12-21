import { useLayoutEffect, useRef, useState } from 'react';

interface BookingTitleProps {
  title: string;
  /** Lines that fit into the block while it is collapsed. */
  maxLines: number;
  expanded: boolean;
  onToggle: () => void;
}

/** Becomes a button only when the text is cut off, to avoid extra Tab stops. */
export function BookingTitle({ title, maxLines, expanded, onToggle }: BookingTitleProps) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [truncated, setTruncated] = useState(false);

  useLayoutEffect(() => {
    function measure() {
      const text = textRef.current;
      // Expanded text is never cut off, so it cannot be measured.
      if (text && !expanded) {
        setTruncated(text.scrollHeight > text.clientHeight);
      }
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [title, maxLines, expanded]);

  const text = (
    <span
      ref={textRef}
      style={expanded ? undefined : { WebkitLineClamp: maxLines }}
      className={`text-sm leading-[18px] font-medium wrap-anywhere ${expanded ? 'block' : 'line-clamp-1'}`}
    >
      {title}
    </span>
  );

  return truncated ? (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className="block w-full cursor-pointer rounded-xs text-left -outline-offset-2"
    >
      {text}
    </button>
  ) : (
    text
  );
}
