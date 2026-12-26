import { useState } from "react";
import {
  AppShell,
  Button,
  Page,
  PergolaProvider,
  Progress,
  Section,
  Skeleton,
  usePoll,
} from "../../../index";

const read = async ({ signal }: { signal: AbortSignal }): Promise<string[]> =>
  (await fetch("/api/items", { signal })).json();

function Items() {
  const { data } = usePoll({ key: "items", read, every: null });
  const [presses, setPresses] = useState(0);
  return (
    <Page title="Items">
      <Section title="Watched items">
        {data ? data.map((item) => <p key={item}>{item}</p>) : <Skeleton lines={3} />}
      </Section>
      <Progress label="Storage" value={40} />
      <Button onClick={() => setPresses(presses + 1)}>Pressed {presses}</Button>
    </Page>
  );
}

const THEME = { storageKey: "drawn.theme" };

/** An app that is drawn ahead and then taken over. */
export const app = (
  <PergolaProvider theme={THEME}>
    <AppShell brand="Lookout" nav={[{ label: "Items", href: "/" }]} currentPath="/">
      <Items />
    </AppShell>
  </PergolaProvider>
);
