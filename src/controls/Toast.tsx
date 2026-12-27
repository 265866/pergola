import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import {
  IconAlert,
  IconCheckCircle,
  IconCircleAlert,
  type IconComponent,
  IconInfo,
  IconX,
} from "../lib/icons";
import type { ActionItem } from "../lib/types";
import { useLabels } from "../provider/context";
import { isLayerOpen, useCover } from "../provider/layers";
import { useText } from "../provider/text";
import { Button } from "./Button";
import { isGiven } from "./field";
import { hold, markPlace, type Place, returnTo } from "./focus";
import { IconButton } from "./IconButton";
import { LinkButton } from "./LinkButton";
import { reachOverDialogs } from "./overDialog";
import { DEFAULT_MAX, isProblem, type ToastItem, toasts } from "./toastStore";

export interface ToastOptions {
  /** "ok" and "info" leave on their own. "warning" and "danger" stay until dismissed. */
  tone?: "ok" | "info" | "warning" | "danger" | undefined;
  title: ReactNode;
  detail?: ReactNode | undefined;
  /** One thing to do about it, such as Undo or a link. */
  action?: ActionItem | undefined;
  /**
   * What it is about, such as an item's id. A newer toast about the same thing replaces the older
   * one, and `dismissToast` can clear it once that thing is opened.
   */
  about?: string | undefined;
  /** Milliseconds, or false to stay. Defaults to 4000, and 8000 with an action. */
  duration?: number | false | undefined;
}

/** Shows a toast, from anywhere. Returns an id for `dismissToast`. Needs one `ToastHost`. */
export function toast(options: ToastOptions): string {
  return toasts.add(options);
}

/** Dismisses a toast by its id, or every toast about something. */
export function dismissToast(target: string | { about: string }): void {
  toasts.remove(target);
}

/** Clears everything, such as at sign-out. */
export function clearToasts(): void {
  toasts.clear();
}

export interface ToastHostProps {
  /** How many show at once. Older quiet ones leave first, and a problem never does. Defaults to 3. */
  max?: number | undefined;
}

const ICONS: Record<"ok" | "info" | "warning" | "danger", IconComponent> = {
  ok: IconCheckCircle,
  info: IconInfo,
  warning: IconAlert,
  danger: IconCircleAlert,
};

const FOCUSABLE = "a[href], button";

/** Counts down only while nothing holds the toasts, and keeps what was left when it stops. */
function useLeave(item: ToastItem, held: boolean): void {
  const { id, options } = item;
  const usual = options.action ? 8000 : 4000;
  const duration = options.duration ?? (isProblem(options) ? false : usual);
  useEffect(() => {
    if (duration === false || held) return;
    const left = item.left ?? duration;
    const started = performance.now();
    const timer = setTimeout(() => toasts.remove(id), left);
    return () => {
      clearTimeout(timer);
      item.left = Math.max(0, left - (performance.now() - started));
    };
  }, [item, id, duration, held]);
}

/**
 * For so many milliseconds a toast has to stand still before it takes a press, and the place of one that has left
 * takes the press for nothing: a slow double tap, or a finger on its way to what was there a moment ago.
 */
const STILL = 400;

/** One toast in the list. `gone` is the height of the place that it left. */
interface Slot {
  item: ToastItem;
  gone: number | null;
}

/** What is on the screen. It follows what there is to say, but never under a finger. */
interface View {
  places: readonly Slot[];
  isOver: boolean;
}

/** Too low for three toasts, and a dialog keeps 320px. */
const LOW = "(max-height: 599.98px)";
const LOW_UNDER = "(max-height: 759.98px)";

function useView(region: RefObject<HTMLElement | null>, max: number, isPressed: boolean) {
  const all = useSyncExternalStore(toasts.subscribe, toasts.get, toasts.getServer);
  const cover = useCover();
  const isOver = cover === "dialog";
  const isLow = useMediaQuery(isOver ? LOW_UNDER : LOW);
  const [view, setView] = useState<View>({ places: [], isOver });
  useLayoutEffect(() => {
    if (isPressed) return;
    const wanted = all
      .filter(({ options }) => !cover || (isOver && options.tone === "danger"))
      .slice(isLow ? -1 : -Math.max(1, max));
    const heightOf = ({ id }: ToastItem) =>
      region.current?.querySelector(`[data-toast="${id}"]`)?.getBoundingClientRect().height ?? 0;
    const places = [
      ...wanted.map((item) => ({ item, gone: null })),
      // One that only waits is not in the page at all.
      ...view.places
        .filter(({ item }) => !all.includes(item))
        .map(({ item, gone }) => ({ item, gone: gone ?? heightOf(item) })),
    ].sort((a, b) => a.item.number - b.item.number);
    const isSame = ({ item, gone }: Slot, index: number) =>
      item === view.places[index]?.item && gone === view.places[index]?.gone;
    if (places.length === view.places.length && places.every(isSame) && isOver === view.isOver) {
      return;
    }
    setView({ places, isOver });
  });
  const forget = useCallback(
    (item: ToastItem) =>
      setView((now) => ({ ...now, places: now.places.filter((place) => place.item !== item) })),
    [],
  );
  return { ...view, view, forget };
}

/** Where a toast was. The others move up only once a finger that was on its way has come. */
function Gone({
  item,
  height,
  held,
  onEnd,
}: {
  item: ToastItem;
  height: number;
  held: boolean;
  onEnd: (item: ToastItem) => void;
}): ReactElement {
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(onEnd, STILL, item);
    return () => clearTimeout(timer);
  }, [held, item, onEnd]);
  return <div className="pg-toast-place" style={{ height }} />;
}

/**
 * Nothing in the list changes from the moment a finger or a button goes down on it until the click that comes of it.
 * And such a click counts only for the control that it began on, once that had stood still. A key, a screen reader
 * and a script press with a click alone, which always counts.
 */
function usePresses(movedAt: RefObject<number>) {
  const [isPressed, setPressed] = useState(false);
  const press = useRef<{ on: Element | null; isReady: boolean }>({ on: null, isReady: false });
  const down = useRef(new Set<number>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const end = () => {
    clearTimeout(timer.current);
    setPressed(false);
  };
  const lift = (event: PointerEvent, wait: boolean) => {
    if (!down.current.delete(event.pointerId) || down.current.size > 0) return;
    clearTimeout(timer.current);
    if (wait) timer.current = setTimeout(end, STILL);
    else end();
  };
  return {
    isPressed,
    handlers: {
      onPointerDownCapture(event: PointerEvent) {
        clearTimeout(timer.current);
        down.current.add(event.pointerId);
        press.current = {
          on: (event.target as Element).closest("a, button"),
          isReady: performance.now() - movedAt.current >= STILL,
        };
        setPressed(true);
      },
      onPointerUp: (event: PointerEvent) => lift(event, true),
      onPointerCancel: (event: PointerEvent) => lift(event, false),
      onClickCapture(event: MouseEvent) {
        const target = event.target as Element;
        const { on, isReady } = press.current;
        const isMeant = event.detail === 0 || (isReady && on?.contains(target));
        // The app may have taken the toast back while the finger was down.
        if (!isMeant || !toasts.has(target.closest(".pg-toast")?.getAttribute("data-toast"))) {
          event.preventDefault();
          event.stopPropagation();
        }
        end();
      },
    },
    /** A mouse that leaves with its button down lets go of it elsewhere, which is not heard here. */
    leave: (event: PointerEvent) => lift(event, false),
  };
}

function ToastAction({ id, action }: { id: string; action: ActionItem }): ReactElement {
  const looks = { className: "pg-toast-action", size: "sm" as const, icon: action.icon };
  if (action.href !== undefined) {
    return (
      <LinkButton
        {...looks}
        href={action.href}
        external={action.external}
        {...(action.download === undefined ? {} : { download: action.download })}
        disabledReason={action.disabledReason}
        onClick={() => toasts.remove(id)}
      >
        {action.label}
      </LinkButton>
    );
  }
  return (
    <Button
      {...looks}
      busy={action.busy}
      disabledReason={action.disabledReason}
      onClick={() => {
        toasts.remove(id);
        action.onSelect?.();
      }}
    >
      {action.label}
    </Button>
  );
}

function ToastCard({ item, held }: { item: ToastItem; held: boolean }): ReactElement {
  const labels = useLabels();
  const text = useText();
  const { id, options } = item;
  const { tone = "info", title, detail, action } = options;
  const Icon = ICONS[tone];
  useLeave(item, held);
  const [isOld] = useState(item.isOld);
  useEffect(() => {
    item.isOld = true;
  }, [item]);
  return (
    <div
      className="pg-toast"
      data-tone={tone}
      data-toast={id}
      role={isOld ? "group" : tone === "danger" ? "alert" : "status"}
      aria-live={isOld ? "off" : undefined}
      aria-atomic="true"
      tabIndex={-1}
    >
      <Icon className="pg-toast-icon" size={16} />
      <div className="pg-toast-words">
        <div className="pg-toast-title">{text(title)}</div>
        {isGiven(detail) ? <div className="pg-toast-detail">{text(detail)}</div> : null}
        {action ? <ToastAction id={id} action={action} /> : null}
      </div>
      <IconButton
        className="pg-toast-close"
        size="sm"
        label={labels.dismiss}
        icon={<IconX size={14} />}
        onClick={() => toasts.remove(id)}
      />
    </div>
  );
}

/**
 * Shows the toasts: bottom right, above any save bar, and under the page strip on a phone. Put one
 * inside the provider.
 *
 * While a dialog of the library is open, only a problem of tone "danger" shows, and the dialog makes room for it. The
 * rest waits, and so does all while the phone's menu or a dialog that called `useLayer` is open.
 */
export function ToastHost({ max = DEFAULT_MAX }: ToastHostProps): ReactElement {
  const labels = useLabels();
  const region = useRef<HTMLElement>(null);
  /** When something in the list last came, went or moved. */
  const movedAt = useRef(0);
  const { isPressed, handlers, leave } = usePresses(movedAt);
  const { view, places, isOver, forget } = useView(region, max, isPressed);
  const any = places.some(({ gone }) => gone === null);
  /** Where focus was before it came to the toasts. */
  const before = useRef<Place | null>(null);
  /** The place in the list of the toast that has focus, or -1. */
  const focused = useRef(-1);
  /** Set while focus moves on from a toast that has gone, which is not a new visit. */
  const moving = useRef(false);
  const [over, setOver] = useState(false);
  const [inside, setInside] = useState(false);
  const hidden = useSyncExternalStore(
    subscribeToVisibility,
    () => document.hidden,
    () => false,
  );

  useEffect(() => toasts.setMax(max), [max]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each time the view is another.
  useLayoutEffect(() => {
    movedAt.current = performance.now();
  }, [view]);
  useLayoutEffect(() => (any ? reachOverDialogs() : undefined), [any]);

  // Pages and dialogs keep their buttons clear of this height.
  useLayoutEffect(() => {
    const element = region.current;
    if (!any || !element) return;
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--pg-toast-height", `${Math.ceil(element.offsetHeight) + 16}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--pg-toast-height");
    };
  }, [any]);

  useEffect(() => {
    if (!any) {
      setOver(false);
      return;
    }
    const jump = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "F6" || event.ctrlKey || event.altKey || event.metaKey) return;
      const element = region.current;
      if (!element) return;
      event.preventDefault();
      if (element.contains(document.activeElement)) returnTo(before.current);
      else [...element.querySelectorAll<HTMLElement>(".pg-toast")].pop()?.focus();
    };
    document.addEventListener("keydown", jump);
    return () => document.removeEventListener("keydown", jump);
  }, [any]);

  // The toast that had focus may have just gone. Focus goes to the next one, then back.
  useLayoutEffect(() => {
    const element = region.current;
    if (focused.current === -1 || !element) return;
    const { activeElement } = document;
    if (activeElement !== null && activeElement !== document.body) {
      if (element.contains(activeElement)) return;
      // A dialog has taken it, and the toast may have gone before that was heard.
      focused.current = -1;
      setInside(false);
      return;
    }
    const cards = element.querySelectorAll<HTMLElement>(".pg-toast");
    const next = cards[Math.min(focused.current, cards.length - 1)];
    focused.current = -1;
    setInside(false);
    if (!next) {
      returnTo(before.current);
      return;
    }
    moving.current = true;
    next.focus({ preventScroll: true });
    moving.current = false;
  });

  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { target, currentTarget } = event;
    if (!(target instanceof Element)) return;
    const { toast: id } = target.closest<HTMLElement>(".pg-toast")?.dataset ?? {};
    if (event.key === "Escape" && id) {
      // Only the toast closes, not the dialog it is above.
      event.preventDefault();
      event.stopPropagation();
      toasts.remove(id);
    }
    if (event.key === "Tab" && isLayerOpen()) {
      // Past the last button, Tab would reach the page that the dialog covers.
      const stops = [...currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const last = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (
        target === last ||
        (event.shiftKey && target === currentTarget.querySelector(".pg-toast"))
      ) {
        event.preventDefault();
        returnTo(before.current);
      }
    }
  };

  return (
    <section
      className="pg-toasts"
      ref={region}
      data-over={isOver || undefined}
      role={any ? "region" : undefined}
      aria-label={any ? labels.notifications : undefined}
      aria-keyshortcuts={any ? "F6" : undefined}
      aria-live="polite"
      aria-relevant="additions"
      {...handlers}
      onKeyDown={keyDown}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setOver(true);
      }}
      onPointerLeave={(event) => {
        setOver(false);
        if (event.pointerType === "mouse") leave(event);
      }}
      onFocus={(event) => {
        const { relatedTarget, currentTarget, target } = event;
        if (!currentTarget.contains(relatedTarget) && !moving.current) {
          // From nowhere it comes when a dialog gives it back. The reader still came from where they did.
          before.current = markPlace(relatedTarget) ?? before.current;
          // Never open, because focus goes to a toast or back, and not to the list of them.
          hold(currentTarget, before.current).open = false;
        }
        const cards = [...currentTarget.querySelectorAll(".pg-toast")];
        focused.current = cards.findIndex((card) => card.contains(target));
        setInside(true);
      }}
      onBlur={(event) => {
        const { target, currentTarget } = event;
        // A toast that is going away also loses focus. The effect above looks after that.
        queueMicrotask(() => {
          if (!target.isConnected || currentTarget.contains(document.activeElement)) return;
          focused.current = -1;
          setInside(false);
        });
      }}
    >
      {places.map(({ item, gone }) =>
        gone === null ? (
          <ToastCard key={item.id} item={item} held={over || inside || hidden || isPressed} />
        ) : (
          <Gone key={item.id} item={item} height={gone} held={isPressed} onEnd={forget} />
        ),
      )}
    </section>
  );
}

function subscribeToVisibility(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
