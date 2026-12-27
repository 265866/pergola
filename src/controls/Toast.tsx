import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useGuardAhead, withGuard } from "#late/toasts";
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

/** So much of a card shows a line of it. */
const LINE = 48;

/**
 * Counts down only while the card can be seen and nothing holds it, and keeps what was left when it stops. In a low
 * window, cards may be out of view in the list.
 */
function useLeave(item: ToastItem, held: boolean, card: RefObject<HTMLElement | null>): void {
  const { id, options } = item;
  const usual = options.action ? 8000 : 4000;
  const duration = options.duration ?? (isProblem(options) ? false : usual);
  const leaves = duration !== false;
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!leaves || !card.current || typeof IntersectionObserver !== "function") return;
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { intersectionRect, boundingClientRect } of entries) {
          setSeen(intersectionRect.height >= Math.min(LINE, boundingClientRect.height));
        }
      },
      { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
    );
    watch.observe(card.current);
    return () => watch.disconnect();
  }, [leaves, card]);
  useEffect(() => {
    if (duration === false || held || !seen) return;
    const left = item.left ?? duration;
    const started = performance.now();
    const timer = setTimeout(() => toasts.remove(id), left);
    return () => {
      clearTimeout(timer);
      item.left = Math.max(0, left - (performance.now() - started));
    };
  }, [item, id, duration, held, seen]);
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
  const card = useRef<HTMLDivElement>(null);
  useLeave(item, held, card);
  return (
    <div
      ref={card}
      className="pg-toast"
      data-tone={tone}
      data-toast={id}
      role={tone === "danger" ? "alert" : "status"}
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
 * They wait, and their time does too, while the phone's menu is open, a `<dialog>` is modal, or a dialog that is not
 * the library's is where they are. The library's own make room for a problem of tone "danger", and the rest waits.
 */
export function ToastHost({ max = DEFAULT_MAX }: ToastHostProps): ReactElement {
  const labels = useLabels();
  const all = useSyncExternalStore(toasts.subscribe, toasts.get, toasts.getServer);
  const cover = useCover();
  const isOver = cover === "dialog";
  // More problems than fit wait here, and come back when there is room.
  const shown = all
    .filter(({ options }) => !isOver || options.tone === "danger")
    .slice(-Math.max(1, max));
  /** A dialog of the app is where they are. They stay laid out, and unseen, to tell when it no longer is. */
  const [covered, setCovered] = useState(false);
  const waits = covered || cover === "drawer";
  const some = shown.length > 0;
  const any = some && !waits;
  const newest = shown[shown.length - 1]?.id;
  const region = useRef<HTMLElement>(null);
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
  useLayoutEffect(() => {
    if (waits && region.current?.contains(document.activeElement)) returnTo(before.current);
  }, [waits]);
  useLayoutEffect(() => (any ? reachOverDialogs() : undefined), [any]);

  useGuardAhead();
  useLayoutEffect(() => {
    const element = region.current;
    if (!some || !element) return;
    let isOver = false;
    let end = () => {};
    withGuard((guard) => {
      if (!isOver) end = guard(element, setCovered);
    });
    return () => {
      isOver = true;
      end();
    };
  }, [some]);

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

  // The newest is the last one, which a low window may have out of view. The reader's own place stays.
  const isRead = over || inside;
  useLayoutEffect(() => {
    const element = region.current;
    if (newest && element && !isRead) element.scrollTop = element.scrollHeight;
  }, [newest, isRead]);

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
      else element.querySelector<HTMLElement>(".pg-toast:last-child")?.focus();
    };
    document.addEventListener("keydown", jump);
    return () => document.removeEventListener("keydown", jump);
  }, [any]);

  // The toast that had focus may have just gone. Focus goes to the next one, then back.
  useLayoutEffect(() => {
    const element = region.current;
    if (focused.current === -1 || !element) return;
    const { activeElement } = document;
    if (activeElement !== null && activeElement !== document.body) return;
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
      data-waits={waits || undefined}
      role={any ? "region" : undefined}
      aria-label={any ? labels.notifications : undefined}
      aria-keyshortcuts={any ? "F6" : undefined}
      aria-live="polite"
      aria-relevant="additions"
      tabIndex={any ? -1 : undefined}
      onKeyDown={keyDown}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setOver(true);
      }}
      onPointerLeave={() => setOver(false)}
      onFocus={(event) => {
        const { relatedTarget, currentTarget, target } = event;
        if (!currentTarget.contains(relatedTarget) && !moving.current) {
          before.current = markPlace(relatedTarget);
          hold(currentTarget, before.current);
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
      {shown.map((item) => (
        <ToastCard key={item.id} item={item} held={isRead || hidden || waits} />
      ))}
    </section>
  );
}

function subscribeToVisibility(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
