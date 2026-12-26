import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Which dialogs, menus and drawers are open, newest last. A page shortcut asks here before it acts,
 * because these are not `<dialog>` elements that a selector could find.
 */
const open: symbol[] = [];
const listeners = new Set<() => void>();

const announce = () => {
  for (const listener of [...listeners]) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Whether any dialog, menu, popup or drawer is open. Works outside React. */
export function isLayerOpen(): boolean {
  return open.length > 0;
}

/** The same for a part, which is drawn again when it changes. With `watch` false it stays false. */
export function useIsLayerOpen(watch = true): boolean {
  return useSyncExternalStore(
    subscribe,
    () => watch && isLayerOpen(),
    () => false,
  );
}

/** Marks a layer as open until the returned function is called. */
export function openLayer(id: symbol = Symbol("layer")): () => void {
  open.push(id);
  announce();
  return () => {
    const index = open.lastIndexOf(id);
    if (index === -1) return;
    open.splice(index, 1);
    announce();
  };
}

/**
 * Registers a layer while `isOpen` is true. `isTop()` says whether it is the newest one, which is
 * the only one Escape should close.
 */
export function useLayer(isOpen: boolean): { isTop: () => boolean } {
  const layer = useRef<{ id: symbol; isTop: () => boolean } | null>(null);
  if (layer.current === null) {
    const id = Symbol("layer");
    layer.current = { id, isTop: () => open[open.length - 1] === id };
  }
  const { id, isTop } = layer.current;
  useEffect(() => (isOpen ? openLayer(id) : undefined), [isOpen, id]);
  return { isTop };
}
