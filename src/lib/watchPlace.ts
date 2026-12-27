const STEPS = /* @__PURE__ */ Array.from({ length: 101 }, (_, step) => step / 100);

/**
 * Calls back when an element is no longer where it was, whatever moved it. The browser watches a frame
 * drawn exactly around it, so nothing runs while it stays put. Each move draws the frame anew.
 */
export function watchPlace(element: Element, moved: () => void): () => void {
  if (typeof IntersectionObserver !== "function") return () => {};
  let observer: IntersectionObserver;
  const frame = () => {
    const at = element.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const sides = [at.top, clientWidth - at.right, clientHeight - at.bottom, at.left];
    let isFirst = true;
    observer = new IntersectionObserver(
      ([entry]) => {
        // The first report comes by itself, and only matters when it has moved since.
        const now = entry?.boundingClientRect;
        const isSame = isFirst && now?.x === at.x && now.y === at.y;
        isFirst = false;
        if (isSame) return;
        observer.disconnect();
        moved();
        frame();
      },
      { rootMargin: sides.map((side) => `${-Math.floor(side)}px`).join(" "), threshold: STEPS },
    );
    observer.observe(element);
  };
  frame();
  return () => observer.disconnect();
}
