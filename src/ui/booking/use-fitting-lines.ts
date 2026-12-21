import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Counts how many whole lines of the text fit in its box, for line-clamp. Pass
 * enabled = false while the box grows with the text and there is nothing to measure.
 */
export function useFittingLines(content: string, enabled = true) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [lines, setLines] = useState(1);
  const [truncated, setTruncated] = useState(false);

  useLayoutEffect(() => {
    function measure() {
      const box = boxRef.current;
      const text = textRef.current;
      if (!box || !text || !enabled) {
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
  }, [content, enabled]);

  return { boxRef, textRef, lines, truncated };
}
