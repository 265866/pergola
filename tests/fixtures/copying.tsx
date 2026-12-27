import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CopyButton, copyText, PergolaProvider } from "../../index";

/** Two buttons and a place to paste. "Apple" comes when the test says so, as from a server. */
let come: (text: string) => void = () => {};
const apple = () =>
  new Promise<string>((resolve) => {
    come = resolve;
  });

function Page() {
  const [isFirst, setFirst] = useState(true);
  const [calls, setCalls] = useState(0);
  Object.assign(window, { come: () => come("Apple"), next: () => setFirst(false), copyText });
  return (
    <PergolaProvider>
      {isFirst ? (
        <CopyButton key="a" label="First" value={apple} onCopied={() => setCalls(calls + 1)} />
      ) : (
        <CopyButton key="b" label="Second" value={() => "Berry"} />
      )}
      <CopyButton label="Third" value="Cherry" />
      <output>{calls}</output>
      <textarea aria-label="Paste here" />
    </PergolaProvider>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Page />);
