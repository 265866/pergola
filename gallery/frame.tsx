import { Component, type ReactNode, StrictMode, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { PergolaProvider, type ThemeOptions } from "../index";
import { NOW } from "./data";
import { pages } from "./pages";

const query = new URLSearchParams(location.search);
const slug = query.get("part") ?? "";
const only = query.get("state");
const theme: ThemeOptions = { storageKey: "gallery.theme" };

/** Waits for a sample theme, so nothing is ever drawn in the wrong colors. */
async function loadSample(name: string): Promise<void> {
  if (!/^[a-z]+$/.test(name) || name === "base") return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `/themes/${name}.css`;
  await new Promise((resolve, reject) => {
    link.onload = resolve;
    link.onerror = () => reject(new Error(`No sample theme named ${name}`));
    document.head.append(link);
  });
}

/** Shows what a state threw, so one that is not built yet does not empty the page. */
class Catch extends Component<{ children: ReactNode }, { message: string | null }> {
  override state = { message: null };
  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }
  override render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="pg-stub" data-pg-stub="">
        {this.state.message}
      </div>
    );
  }
}

function Frame() {
  const page = useMemo(() => pages.find(({ part }) => part === slug), []);
  if (!page) return <p>No gallery page for "{slug}".</p>;
  const solo = page.states.find(({ name }) => name === only);
  if (solo) {
    return (
      <Catch>
        <solo.Demo />
      </Catch>
    );
  }
  return (
    <div className="g-frame">
      {page.states
        .filter((state) => !state.solo)
        .map(({ name, Demo }) => (
          <div className="g-state" key={name} data-state={name}>
            <p className="g-name">{name}</p>
            <Catch>
              <Demo />
            </Catch>
          </div>
        ))}
    </div>
  );
}

await loadSample(query.get("theme") ?? "base");
await document.fonts.ready;
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <PergolaProvider theme={theme} now={NOW} locale="en-US" timeZone="UTC">
        <Frame />
      </PergolaProvider>
    </StrictMode>,
  );
}
