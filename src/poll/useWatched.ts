import { useEffect, useState } from "react";

const SIGNS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Whether somebody was here lately: false once nothing was moved, pressed or scrolled for `after`
 * milliseconds, and true again at the first sign. For a poll that slows down on a screen that only
 * hangs there: `every: useWatched() ? 15_000 : 120_000`. It reads at once when somebody comes back
 * and the data is older than the shorter wait. Defaults to 5 minutes.
 */
export function useWatched(after = 300_000): boolean {
  const [isWatched, setWatched] = useState(true);
  useEffect(() => {
    let last = performance.now();
    let isHere = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const left = last + after - performance.now();
      if (left > 0) timer = setTimeout(look, left);
      else {
        isHere = false;
        setWatched(false);
      }
    };
    // It runs for every move of a mouse, so it only notes the time.
    const note = () => {
      last = performance.now();
      if (isHere) return;
      isHere = true;
      setWatched(true);
      look();
    };
    const options = { passive: true, capture: true };
    for (const sign of SIGNS) window.addEventListener(sign, note, options);
    look();
    return () => {
      clearTimeout(timer);
      for (const sign of SIGNS) window.removeEventListener(sign, note, options);
    };
  }, [after]);
  return isWatched;
}
