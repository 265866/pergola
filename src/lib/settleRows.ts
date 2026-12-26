/** Rows of tables that are long, and whose rows have a height that is known before they are drawn. */
const ROWS = ".pg-table-box[data-long] .pg-table-row";
/** Each slice costs a pass over the whole page, and a large one would hold up the next press. */
const SLICE = 125;
/** All rows are back by then, however busy the page is. */
const LONGEST = 1000;

let stop: (() => void) | null = null;

/** Runs when the browser has nothing better to do. Safari cannot say when that is. */
const whenIdle = (run: () => void): (() => void) => {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run, { timeout: 500 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 16);
  return () => clearTimeout(id);
};

/**
 * Call it in the same breath as a change that touches every row of a page: a sort.
 * Rows out of view then wait, so the browser answers with the ones that are seen, and does
 * the rest a few at a time while nothing else runs. A row that is scrolled to meanwhile is drawn at
 * once. The browser's find and screen readers miss rows that wait, so it is over within a second, and
 * at once when the tab is hidden, where no frame comes.
 */
export function settleRows(): void {
  stop?.();
  if (document.hidden || document.querySelector(ROWS) === null) return;
  const root = document.documentElement;
  root.setAttribute("data-pg-settling", "");
  let rows: HTMLElement[] = [];
  let done = 0;
  const step = () => {
    if (done === 0) rows = [...document.querySelectorAll<HTMLElement>(ROWS)];
    for (const row of rows.slice(done, done + SLICE)) row.style.contentVisibility = "visible";
    done += SLICE;
    if (done < rows.length) cancel = whenIdle(step);
    else stop?.();
  };
  // The frame that answers comes first.
  const frame = requestAnimationFrame(() => {
    cancel = whenIdle(step);
  });
  let cancel = () => cancelAnimationFrame(frame);
  const end = () => stop?.();
  const deadline = setTimeout(end, LONGEST);
  document.addEventListener("visibilitychange", end);
  stop = () => {
    stop = null;
    cancel();
    clearTimeout(deadline);
    document.removeEventListener("visibilitychange", end);
    root.removeAttribute("data-pg-settling");
    for (const row of rows) row.style.removeProperty("content-visibility");
  };
}
