import { type ComponentType, type ReactElement, useEffect, useState } from "react";
import type { MenuProps } from "./Menu";
import { MenuButton, type MenuPopupProps } from "./MenuButton";

type Popup = ComponentType<MenuPopupProps>;

let loaded: Popup | null = null;

/** A bundler that writes one file has it there. Any other makes a file of it. */
async function load(): Promise<Popup> {
  loaded ??= (await import("./MenuPopup")).MenuPopup;
  return loaded;
}

/** Draws nothing until what it waits for has come. The menu is open by then, unless it was closed again. */
function LaterPopup(props: MenuPopupProps): ReactElement | null {
  const [come, setCome] = useState(() => loaded);
  const [{ setOpen }] = useState(props);
  useEffect(() => {
    if (come) return;
    let isOver = false;
    void load().then(
      (popup) => {
        if (!isOver) setCome(() => popup);
      },
      (error: unknown) => {
        // Another press tries again.
        if (!isOver) setOpen(false);
        throw error;
      },
    );
    return () => {
      isOver = true;
    };
  }, [come, setOpen]);
  const Popup = come;
  return Popup && <Popup {...props} />;
}

/**
 * A `Menu` for a part that often has none. Its button is there from the start, and what it opens is fetched as
 * soon as there is a button.
 */
export function LaterMenu(props: MenuProps): ReactElement {
  useEffect(() => {
    load().catch(() => {});
  }, []);
  return <MenuButton {...props} popup={LaterPopup} />;
}
