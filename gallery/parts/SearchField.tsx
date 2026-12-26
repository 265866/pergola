import { useState } from "react";
import { SearchField } from "../../index";
import type { GalleryPage } from "../types";

function Search({ start }: { start: string }) {
  const [value, setValue] = useState(start);
  return <SearchField label="Search items" shortcut="/" value={value} onChange={setValue} />;
}

export default {
  part: "SearchField",
  states: [
    { name: "Empty", Demo: () => <Search start="" /> },
    { name: "With text", Demo: () => <Search start="tools" /> },
  ],
} satisfies GalleryPage;
