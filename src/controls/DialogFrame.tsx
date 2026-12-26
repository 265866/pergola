import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { type MouseEvent, type ReactElement, useEffect, useRef, useState } from "react";
import { cx } from "../lib/cx";
import { IconX } from "../lib/icons";
import { useLabels } from "../provider/context";
import { useLayer } from "../provider/layers";
import { useText } from "../provider/text";
import type { DialogProps } from "./Dialog";
import { FieldContext, isGiven } from "./field";
import { useReturnFocus } from "./focus";
import { IconButton } from "./IconButton";
import { useBothRefs } from "./refs";

export interface DialogFrameProps extends DialogProps {
  /** A question that must be answered, for `ConfirmDialog`. It has no close button. */
  alert?: boolean | undefined;
  className?: string | undefined;
}

/** Keeps a press on empty space from taking focus out of the dialog. */
const keepFocus = (event: MouseEvent) => {
  if (event.target === event.currentTarget) event.preventDefault();
};

/** Whether a box has more than it shows, so that the keyboard can be let in to scroll it. */
function useScrolls(open: boolean): [boolean, (element: HTMLElement | null) => void] {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    if (!open || !box) return;
    const measure = () => setScrolls(box.scrollHeight > box.clientHeight + 1);
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    for (const child of box.children) observer.observe(child);
    return () => observer.disconnect();
  }, [open, box]);
  return [scrolls, setBox];
}

/** The box that `Dialog` and `ConfirmDialog` share. */
export function DialogFrame({
  open,
  onClose,
  title,
  icon,
  description,
  size = "md",
  footer,
  status,
  busy = false,
  closeOnOutside = false,
  closeOnEscape = true,
  initialFocus,
  finalFocus,
  padding = "normal",
  onClosed,
  alert = false,
  className,
  children,
}: DialogFrameProps): ReactElement {
  const labels = useLabels();
  const text = useText();
  const popup = useRef<HTMLDivElement>(null);
  const holdFocus = useReturnFocus(open, finalFocus);
  const setPopup = useBothRefs<HTMLDivElement>(popup, holdFocus);
  const [scrolls, setBody] = useScrolls(open);
  useLayer(open);
  const Root = alert ? AlertDialog.Root : Dialog.Root;

  return (
    <Root
      open={open}
      onOpenChange={(next: boolean, details: Dialog.Root.ChangeEventDetails) => {
        if (next) return;
        // The app decides. Base UI only reports what was asked.
        details.cancel();
        if (busy) return;
        if (details.reason === "escape-key" && closeOnEscape) onClose("escape");
        if (details.reason === "outside-press" && closeOnOutside) onClose("outside");
      }}
      onOpenChangeComplete={(isOpen: boolean) => {
        if (!isOpen) onClosed?.();
      }}
    >
      <Dialog.Portal className="pg-dialog-portal">
        <Dialog.Backdrop className="pg-dialog-backdrop" forceRender onMouseDown={keepFocus} />
        <Dialog.Viewport
          className="pg-dialog-viewport"
          data-size={size}
          onMouseDown={keepFocus}
          onClick={(event) => {
            // Base UI never closes an alert dialog from the outside, and a question may.
            if (!alert || !closeOnOutside || busy) return;
            if (event.target === event.currentTarget) onClose("outside");
          }}
        >
          <Dialog.Popup
            ref={setPopup}
            className={cx("pg-dialog", className)}
            data-size={size}
            data-padding={padding}
            data-scrolls={scrolls || undefined}
            aria-busy={busy || undefined}
            initialFocus={() => initialFocus?.current ?? popup.current}
            finalFocus={false}
          >
            <FieldContext value={null}>
              <div className="pg-dialog-head">
                {isGiven(icon) ? <span className="pg-dialog-icon">{icon}</span> : null}
                <div className="pg-dialog-words">
                  <Dialog.Title className="pg-dialog-title">{text(title)}</Dialog.Title>
                  {isGiven(description) ? (
                    <Dialog.Description className="pg-dialog-description" render={<div />}>
                      {text(description)}
                    </Dialog.Description>
                  ) : null}
                </div>
                {alert ? null : (
                  <IconButton
                    className="pg-dialog-close"
                    label={labels.close}
                    icon={<IconX size={16} />}
                    disabled={busy}
                    onClick={() => onClose("close-button")}
                  />
                )}
              </div>
              {isGiven(children) ? (
                <div className="pg-dialog-body" ref={setBody} tabIndex={scrolls ? 0 : undefined}>
                  {children}
                </div>
              ) : null}
              {isGiven(status) ? <div className="pg-dialog-status">{status}</div> : null}
              {isGiven(footer) ? <div className="pg-dialog-footer">{footer}</div> : null}
            </FieldContext>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Root>
  );
}
