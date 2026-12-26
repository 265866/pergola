import { StrictMode, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { GROUPS, type GroupId, PARTS } from "../contract/parts";
import {
  AppShell,
  Button,
  type NavGroup,
  Page,
  PergolaProvider,
  Section,
  type ThemeOptions,
  useTheme,
} from "../index";
import { pages } from "./pages";
import type { GalleryPage } from "./types";

const theme: ThemeOptions = { storageKey: "gallery.theme" };
const SAMPLES = ["base", "purple", "blue", "pink"] as const;

const titleOf = (slug: string) => PARTS.find((part) => part.slug === slug)?.name ?? slug;

const nav: NavGroup[] = [
  { items: [{ label: "Example page", href: "#Example" }] },
  ...(Object.keys(GROUPS) as GroupId[]).map((group) => ({
    title: GROUPS[group].title,
    items: PARTS.filter((part) => part.group === group).map((part) => ({
      label: part.name,
      href: `#${part.slug}`,
    })),
  })),
];

const useHash = () =>
  useSyncExternalStore(
    (listener) => {
      window.addEventListener("hashchange", listener);
      return () => window.removeEventListener("hashchange", listener);
    },
    () => location.hash,
  );

function Preview({ page }: { page: GalleryPage }) {
  const [phone, setPhone] = useState(false);
  const [sample, setSample] = useState<string>("base");
  const { mode } = useTheme();
  const solos = page.states.filter((state) => state.solo);
  const views = page.states.length > solos.length ? ["All states"] : [];
  const names = [...views, ...solos.map(({ name }) => name)];
  const [picked, setPicked] = useState<string | null>(null);
  const view = picked !== null && names.includes(picked) ? picked : names[0];
  const query = new URLSearchParams({ part: page.part, theme: sample });
  if (view && view !== "All states") query.set("state", view);

  return (
    <>
      <div className="g-controls">
        <div className="g-row">
          {SAMPLES.map((name) => (
            <Button key={name} size="sm" pressed={name === sample} onClick={() => setSample(name)}>
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </Button>
          ))}
        </div>
        <Button size="sm" pressed={phone} onClick={() => setPhone(!phone)}>
          Phone width
        </Button>
      </div>
      {names.length > 1 ? (
        <div className="g-row">
          {names.map((name) => (
            <Button
              key={name}
              size="sm"
              variant="ghost"
              pressed={name === view}
              onClick={() => setPicked(name)}
            >
              {name}
            </Button>
          ))}
        </div>
      ) : null}
      <Section aria-label="Preview">
        <iframe
          key={`${query}-${mode}`}
          className="g-preview"
          data-phone={phone || undefined}
          title={`${page.part} preview`}
          src={`/frame.html?${query}`}
        />
      </Section>
    </>
  );
}

function Gallery() {
  const hash = useHash();
  const slug = decodeURIComponent(hash.slice(1)) || "Example";
  const page = pages.find(({ part }) => part === slug);
  const title = slug === "Example" ? "Example page" : titleOf(slug);
  return (
    <AppShell
      brand={{ name: "Pergola", href: "#Example" }}
      nav={nav}
      currentPath={hash || "#Example"}
      phoneNav="menu"
    >
      <Page
        title={title}
        headline={<h1 className="pg-sr-only">{title}</h1>}
        width="wide"
        documentTitle={`${title} · Pergola`}
      >
        {page ? <Preview key={slug} page={page} /> : <p className="g-text">No page yet.</p>}
      </Page>
    </AppShell>
  );
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <PergolaProvider theme={theme}>
        <Gallery />
      </PergolaProvider>
    </StrictMode>,
  );
}
