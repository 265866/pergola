import { useState } from "react";
import { List, ListRow, LoadMore, Pagination, Section } from "../../index";
import type { GalleryPage } from "../types";

function Growing() {
  const [count, setCount] = useState(10);
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const more = () => {
    setAsked((times) => times + 1);
    setBusy(true);
    setTimeout(() => {
      setCount((now) => now + 10);
      setBusy(false);
    }, 20);
  };
  return (
    <main className="g-frame" data-asked={asked}>
      <h1 className="pg-sr-only">Entries</h1>
      <ol style={{ margin: 0, paddingInlineStart: 28 }}>
        {Array.from({ length: count }, (_, row) => `Entry ${row + 1}`).map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ol>
      <LoadMore auto busy={busy} onMore={count < 40 ? more : null} end="Start of history" />
    </main>
  );
}

export default {
  part: "Pagination",
  states: [
    {
      name: "Newer and older",
      Demo: () => (
        <Pagination label="Alert pages" newer={null} older={{ href: "#older" }} range="1 to 50" />
      ),
    },
    {
      name: "Loading the next page",
      Demo: () => (
        <Pagination
          label="Log pages"
          newer={{ onSelect: () => {} }}
          older={{ onSelect: () => {} }}
          range="Page 2 of 7"
          busy
        />
      ),
    },
    { name: "Load more", Demo: () => <LoadMore onMore={() => {}} note="50 of 1,204" /> },
    { name: "Loading more", Demo: () => <LoadMore busy onMore={() => {}} note="50 of 1,204" /> },
    {
      name: "Failed",
      Demo: () => (
        <LoadMore
          onMore={() => {}}
          note="50 of 1,204"
          error="no answer from https://log.example.test/a/long/path/without-spaces/7f3c9d21e8b04a6f9c1d2e3f"
        />
      ),
    },
    { name: "The end", Demo: () => <LoadMore onMore={null} end="Start of history" /> },
    {
      name: "Under rows, in a section",
      Demo: () => (
        <Section title="History">
          <List label="History">
            <ListRow title="Copied example/tools" />
            <ListRow title="Copied sample/tile-engine" />
          </List>
          <LoadMore onMore={() => {}} note="2 of 1,204" />
        </Section>
      ),
    },
    { name: "Loads by itself", solo: true, Demo: Growing },
  ],
} satisfies GalleryPage;
