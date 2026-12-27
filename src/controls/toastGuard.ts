import { watchPlace } from "../lib/watchPlace";

/*
 * Two things that toasts need while something else is on the screen: to wait while a dialog that is not the library's
 * is where they are, and that a tap meant for one never reaches anything else.
 */

const DIALOGS = ':is(dialog, [role="dialog"], [role="alertdialog"]):not(.pg-dialog, .pg-sidebar)';
/** What makes a dialog, and what one that stays in the page may be hidden or moved with. */
const LOOKS = ["open", "role", "class", "style", "hidden", "inert", "aria-hidden"];
const ENDS = ["transitionend", "transitioncancel", "animationend"];
const PRESS =
  "pointerdown touchstart pointerup pointercancel touchend mousedown mouseup click dblclick".split(
    " ",
  );
/** How long the place that a toast left takes no tap, in milliseconds: a slow double tap, and one on its way. */
const GONE = 500;
const MOVED = 400;

const boxOf = (element: Element) => element.getBoundingClientRect();

let left: { box: DOMRect; until: number; isGone: boolean }[] = [];
/** A finger's press, from its start until the click that comes of it. Without `on` it may press nothing. */
let press: { pointer: number; on: Element | null; isDown: boolean } | null = null;
let hosts = 0;
let rest: ReturnType<typeof setTimeout> | undefined;

/**
 * Lets a finger press only what it went down on. Toasts come and go by themselves, so by the time it is lifted that
 * may be gone, or be another one. A mouse holds the toasts while it is over them, and a key presses what has focus.
 */
function guard(event: Event): void {
  const { type } = event;
  const target = event.target as Element;
  const { pointerId, pointerType, isPrimary, clientX: x, clientY: y } = event as PointerEvent;
  if (type === "pointerdown") {
    if (!isPrimary || (press?.isDown && pointerType === "mouse")) return;
    const toast = target.closest?.(".pg-toast");
    // Another toast may be where one went, and the second tap of two is not for that either.
    const isLate = left.some(
      ({ box, until, isGone }) =>
        until > performance.now() &&
        (isGone || !toast) &&
        x >= box.left &&
        x <= box.right &&
        y >= box.top &&
        y <= box.bottom,
    );
    const on = (!isLate && (target.closest?.("a, button") || toast)) || null;
    press =
      pointerType !== "mouse" && (toast || isLate)
        ? { pointer: pointerId, on, isDown: true }
        : null;
  }
  if (!press || (pointerId !== undefined && pointerId !== press.pointer)) return;
  // A screen reader presses a button with a click that no finger began.
  if (type === "click" && !(event as MouseEvent).detail) return;
  const { on } = press;
  if (type === "pointerup" || type === "pointercancel") {
    press.isDown = false;
    listen();
  }
  if (type === "pointercancel" || (on?.isConnected && on.contains(target))) return;
  event.stopImmediatePropagation();
  if (event.cancelable) event.preventDefault();
}

/**
 * Listens for as long as there are toasts, a finger that went down on one, or the place of one that has just gone.
 * Not for longer: a page that may stop a touch scrolls only once its script has answered.
 */
function listen(): void {
  clearTimeout(rest);
  // The same function twice is one listener.
  if (hosts > 0) {
    for (const type of PRESS)
      window.addEventListener(type, guard, { capture: true, passive: false });
  } else if (!press?.isDown) {
    rest = setTimeout(() => {
      for (const type of PRESS) window.removeEventListener(type, guard, true);
    }, GONE);
  }
}

/** Many dialogs stay in the page all the time, and are hidden in one way or another. */
function isShown(dialog: Element): boolean {
  if (dialog.closest('[inert], [aria-hidden="true"]')) return false;
  // One that fades in is not to be seen yet.
  if (dialog.getAnimations().length > 0) return true;
  return dialog.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
}

/**
 * Looks after the toasts for as long as there are any, and tells when they have to wait. Returns what ends it.
 *
 * They wait for a `<dialog>` that is modal, because the browser lets nobody press what is outside of it, and for any
 * other dialog that is where they are. Only dialogs are looked at, and only when one has come, gone, moved or changed
 * its looks. All else that changes on the page costs nothing but the question whether it is about one.
 */
export function guardToasts(toasts: Element, tell: (waits: boolean) => void): () => void {
  if (typeof ResizeObserver !== "function" || typeof IntersectionObserver !== "function") {
    return () => {};
  }
  let places = new Map<Element, DOMRect>();
  /** Each dialog, with what ends the watch over its place. */
  const dialogs = new Map<Element, () => void>();

  const follow = () => {
    const time = performance.now();
    left = left.filter(({ until }) => until > time);
    const now = new Map([...toasts.children].map((one) => [one, boxOf(one)]));
    for (const [one, box] of places) {
      const next = now.get(one);
      if (!next) left.push({ box, until: time + GONE, isGone: true });
      else if (Math.abs(next.top - box.top) > 9)
        left.push({ box, until: time + MOVED, isGone: false });
    }
    places = now;
  };

  const isInTheWay = (dialog: Element) => {
    if (dialog.contains(toasts) || !isShown(dialog)) return false;
    if (dialog.localName === "dialog" && dialog.matches(":modal")) return true;
    const [box, own] = [boxOf(dialog), boxOf(toasts)];
    return (
      box.left < own.right && box.right > own.left && box.top < own.bottom && box.bottom > own.top
    );
  };
  const look = () => tell([...dialogs.keys()].some(isInTheWay));
  const isAbout = ({ target }: { target: EventTarget | null }) =>
    [...dialogs.keys()].some((dialog) => (target as Node).contains(dialog));
  const end = (event: Event) => {
    if (isAbout(event)) look();
  };

  const find = (root: Element) => {
    for (const dialog of [root, ...root.querySelectorAll(DIALOGS)]) {
      if (!dialog.matches(DIALOGS) || dialogs.has(dialog)) continue;
      dialogs.set(dialog, watchPlace(dialog, look));
      isNews = true;
    }
  };
  let isNews = false;
  const changes = new MutationObserver((records) => {
    isNews = false;
    for (const record of records) {
      if (record.type === "attributes") {
        if ((record.target as Element).matches(DIALOGS)) find(record.target as Element);
        isNews ||= isAbout(record);
      }
      for (const node of record.addedNodes) {
        if (node instanceof Element && node.isConnected) find(node);
      }
    }
    for (const [dialog, unwatch] of dialogs) {
      if (dialog.isConnected && dialog.matches(DIALOGS)) continue;
      unwatch();
      dialogs.delete(dialog);
      isNews = true;
    }
    if (isNews) look();
  });
  changes.observe(document, { subtree: true, childList: true, attributeFilter: LOOKS });
  for (const type of ENDS) document.addEventListener(type, end, true);

  const both = () => {
    follow();
    look();
  };
  const sizes = new ResizeObserver(both);
  sizes.observe(toasts);
  const cards = new MutationObserver(follow);
  cards.observe(toasts, { childList: true });
  window.addEventListener("resize", both);
  toasts.addEventListener("scroll", follow);
  hosts += 1;
  listen();
  find(document.body);
  both();
  return () => {
    follow();
    changes.disconnect();
    for (const type of ENDS) document.removeEventListener(type, end, true);
    for (const unwatch of dialogs.values()) unwatch();
    sizes.disconnect();
    cards.disconnect();
    window.removeEventListener("resize", both);
    toasts.removeEventListener("scroll", follow);
    tell(false);
    hosts -= 1;
    listen();
  };
}
