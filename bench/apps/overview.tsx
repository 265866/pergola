import { usePoll } from "pergola";
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { AT, type Overview } from "./shared/data";
import { OverviewPage } from "./shared/overview";
import { Shell } from "./shared/shell";

async function read({ signal }: { signal: AbortSignal }): Promise<Overview> {
  const answer = await fetch("/api/overview", { signal });
  if (!answer.ok) throw new Error(`The server answered ${answer.status}`);
  return answer.json();
}

function App() {
  const poll = usePoll({ key: "overview", read, every: 30_000 });
  const ready = poll.data !== undefined;
  useEffect(() => {
    if (ready) requestAnimationFrame(() => performance.mark("bench:data"));
  }, [ready]);
  return <OverviewPage poll={poll} />;
}

const now = () => AT;
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Shell now={now}>
      <App />
    </Shell>,
  );
