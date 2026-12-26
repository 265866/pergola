import { Button, PergolaProvider } from "pergola";
import { createRoot } from "react-dom/client";

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <PergolaProvider>
      <Button>Save</Button>
    </PergolaProvider>,
  );
