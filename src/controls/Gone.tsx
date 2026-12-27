import type { ReactElement } from "react";
import { useLabels } from "../provider/context";
import { Button } from "./Button";

/**
 * Says that a part could not be fetched, which happens on a page that was open while the app was updated, and what
 * helps. It comes with the code that fetches, because nothing else may be there any more.
 */
export function Gone({ onClose }: { onClose: () => void }): ReactElement {
  const labels = useLabels();
  return (
    <span className="pg-gone" role="alert">
      {labels.loadFailed}
      <Button size="sm" variant="primary" onClick={() => location.reload()}>
        {labels.reload}
      </Button>
      <Button size="sm" onClick={onClose}>
        {labels.dismiss}
      </Button>
    </span>
  );
}
