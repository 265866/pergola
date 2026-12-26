import { Button, useClipboard } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const { state, copy } = useClipboard();
  return <Button onClick={() => copy("example/tools")}>{state}</Button>;
}

export default { part: "useClipboard", states: [{ name: "State", Demo }] } satisfies GalleryPage;
