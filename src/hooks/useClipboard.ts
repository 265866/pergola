import { useCallback, useEffect, useRef, useState } from "react";

/** Text, or something that produces it. A promise is allowed, and the write still starts in the click. */
export type CopySource = string | (() => string | Promise<string>);

export interface UseClipboard {
  /** "copied" and "failed" last two seconds. */
  state: "idle" | "copied" | "failed";
  /** Copies. Resolves to whether it worked, and never claims success it cannot confirm. */
  copy: (source: CopySource) => Promise<boolean>;
  reset: () => void;
}

const SHOWN_FOR = 2000;

/** A function is often written anew each time a part is drawn, so another one says nothing by itself. */
export const isSameSource = (one: CopySource, other: CopySource): boolean =>
  one === other || (typeof one === "function" && typeof other === "function");

/**
 * Copies text. It also works on plain HTTP, where the browser has no clipboard API, and inside a
 * dialog. Focus stays where it was.
 *
 * Give it what is offered to be copied now, and the state is "idle" as soon as that is another text than the
 * one that was copied. Without that, call `reset()` when the text changes.
 */
export function useClipboard(offered?: CopySource): UseClipboard {
  const [result, setResult] = useState<{
    state: "copied" | "failed";
    source: CopySource;
  } | null>(null);
  const isShown =
    result !== null && (offered === undefined || isSameSource(result.source, offered));
  /** Counts copies and resets, so only the newest one shows its result. */
  const turn = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const reset = useCallback(() => {
    turn.current += 1;
    clearTimeout(timer.current);
    setResult(null);
  }, []);

  const copy = useCallback(
    async (source: CopySource) => {
      // Back to idle first, so copying twice says "Copied" twice.
      reset();
      const mine = turn.current;
      const copied = await copyText(source);
      if (turn.current === mine) {
        setResult({ state: copied ? "copied" : "failed", source });
        timer.current = setTimeout(() => setResult(null), SHOWN_FOR);
      }
      return copied;
    },
    [reset],
  );

  useEffect(
    () => () => {
      turn.current += 1;
      clearTimeout(timer.current);
    },
    [],
  );

  return { state: isShown ? result.state : "idle", copy, reset };
}

/** The same outside React. Call it straight from a click. */
export async function copyText(source: CopySource): Promise<boolean> {
  try {
    const made = typeof source === "string" ? source : source();
    return typeof made === "string" ? await copyNow(made) : await copyLater(made);
  } catch {
    return false;
  }
}

// Browsers leave `navigator.clipboard` out on plain HTTP, whatever its type says.
const getClipboard = () => navigator.clipboard as Partial<Clipboard> | undefined;

async function copyNow(text: string): Promise<boolean> {
  const clipboard = getClipboard();
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Refused, such as in a frame without the permission. The older way may still be allowed.
    }
  }
  return copyByEvent(text);
}

async function copyLater(promise: Promise<string>): Promise<boolean> {
  const clipboard = getClipboard();
  if (clipboard?.write && typeof ClipboardItem === "function") {
    try {
      const blob = promise.then((text) => new Blob([text], { type: "text/plain" }));
      blob.catch(() => {});
      // Safari only allows a write that starts in the click, so it gets the promise and not the text.
      await clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    } catch {
      // An older browser that takes no promises here, or a refusal.
    }
  }
  return copyNow(await promise);
}

/**
 * Hands the text to the copy event. A text field would have to hold and select all of it, which
 * takes seconds for a few megabytes.
 */
function copyByEvent(text: string): boolean {
  let written = false;
  const write = (event: ClipboardEvent) => {
    if (!event.clipboardData) return;
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    event.stopImmediatePropagation();
    written = true;
  };
  // Without the event, `execCommand` may still say true after copying something else.
  const run = () => document.execCommand("copy") && written;
  window.addEventListener("copy", write, true);
  try {
    return run() || withSelection(run);
  } finally {
    window.removeEventListener("copy", write, true);
  }
}

const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"]';
const OPEN_DIALOGS = 'dialog[open], [role="dialog"], [role="alertdialog"]';

/** Safari sends no copy event while nothing is selected, so this selects one hidden character. */
function withSelection(run: () => boolean): boolean {
  const active = document.activeElement;
  // Everything outside an open dialog is inert, and cannot be selected.
  const holder =
    active?.closest(DIALOG) ?? [...document.querySelectorAll(OPEN_DIALOGS)].pop() ?? document.body;
  const selection = document.getSelection();
  if (!selection) return false;
  const ranges = Array.from({ length: selection.rangeCount }, (_, index) =>
    selection.getRangeAt(index).cloneRange(),
  );
  const field =
    active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active : null;
  const [start, end] = [field?.selectionStart ?? null, field?.selectionEnd ?? null];

  const mark = document.createElement("span");
  mark.className = "pg-sr-only";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = ".";
  mark.style.setProperty("user-select", "text");
  mark.style.setProperty("-webkit-user-select", "text");
  holder.append(mark);
  try {
    selection.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(mark);
    selection.addRange(range);
    return run();
  } finally {
    mark.remove();
    selection.removeAllRanges();
    for (const range of ranges) selection.addRange(range);
    if (active instanceof HTMLElement && document.activeElement !== active) {
      active.focus({ preventScroll: true });
    }
    if (start !== null) field?.setSelectionRange(start, end);
  }
}
