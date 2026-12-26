import { useEffect } from "react";
import { clearToasts, ToastHost, toast } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  useEffect(() => {
    toast({ tone: "ok", title: "Copied example/tools", duration: false });
    toast({
      title: "Removed sample/tile-engine",
      action: { id: "undo", label: "Undo", onSelect: () => {} },
      duration: false,
    });
    toast({ tone: "danger", title: "Could not save", detail: "The server did not answer." });
    return clearToasts;
  }, []);
  return <ToastHost />;
}

export default {
  part: "Toast",
  states: [{ name: "Three at once", solo: true, Demo }],
} satisfies GalleryPage;
