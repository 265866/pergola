import { type ReactElement, useContext } from "react";
import { useNow } from "../provider/clock";
import { PergolaContext } from "../provider/context";

interface WithNowProps {
  /** A fixed moment. Nothing listens to the clock then. */
  now: number | undefined;
  /** How often the text can change at this moment, in milliseconds. */
  every: (now: number) => number;
  draw: (now: number) => ReactElement;
}

/** Draws with the shared clock, as seldom as the text allows, or with a moment the app gives. */
export function WithNow({ now, every, draw }: WithNowProps): ReactElement {
  return now === undefined ? <Ticking every={every} draw={draw} /> : draw(now);
}

function Ticking({ every, draw }: Omit<WithNowProps, "now">): ReactElement {
  const { clock } = useContext(PergolaContext);
  return draw(useNow(every(clock.get())));
}

/**
 * For ages: every second around the moment itself, then every 30 seconds. It speeds up early on the
 * way to a moment ahead, so the last minute starts on time.
 */
export function ageStep(at: number): (now: number) => number {
  return (now) => (now - at < 60_000 && at - now < 90_000 ? 1000 : 30_000);
}
