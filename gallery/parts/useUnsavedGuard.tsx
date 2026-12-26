import { useState } from "react";
import { Button, useUnsavedGuard } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty, { what: "the new schedule" });
  return (
    <Button pressed={dirty} onClick={() => setDirty(!dirty)}>
      Unsaved changes
    </Button>
  );
}

export default { part: "useUnsavedGuard", states: [{ name: "Guard", Demo }] } satisfies GalleryPage;
