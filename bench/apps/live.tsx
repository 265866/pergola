import { usePoll } from "pergola";
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import type { Overview } from "./shared/data";
import { OverviewPage } from "./shared/overview";
import { Shell } from "./shared/shell";

/** What the harness reads and sets. It answers polls itself, so no request adds noise. */
interface Live {
  /** The next answer, as the text a server would send. */
  answer: string;
  polls: number;
  every: number | null;
  reload: () => Promise<void>;
}

declare global {
  interface Window {
    live: Live;
  }
}

async function read(): Promise<Overview> {
  window.live.polls += 1;
  return JSON.parse(window.live.answer);
}

function App() {
  const poll = usePoll({ key: "overview", read, every: window.live.every });
  useEffect(() => {
    window.live.reload = poll.reload;
  }, [poll.reload]);
  return <OverviewPage poll={poll} />;
}

const now = () => Date.now();
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Shell now={now}>
      <App />
    </Shell>,
  );
