import { useEffect } from 'react';

/**
 * Sets data-pointer on the root element while the last input was a mouse or a finger.
 * :focus-visible is not enough for focus moved by code: Safari does not focus a tapped
 * button, so the browser cannot tell a tap from a key press and draws the ring.
 */
export function usePointerFlag(): void {
  useEffect(() => {
    const { dataset } = document.documentElement;
    const onPointer = () => {
      dataset.pointer = '';
    };
    const onKey = () => {
      delete dataset.pointer;
    };
    // Capture: the flag must be ready before any handler moves the focus.
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      onKey();
    };
  }, []);
}
