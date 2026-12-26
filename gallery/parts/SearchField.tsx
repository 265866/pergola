import { useState } from "react";
import { SearchField, type SearchFieldProps } from "../../index";
import type { GalleryPage } from "../types";

function Search({ start = "", ...rest }: { start?: string } & Partial<SearchFieldProps>) {
  const [value, setValue] = useState(start);
  return (
    <div className="g-column">
      <SearchField label="Search items" value={value} onChange={setValue} {...rest} />
    </div>
  );
}

export default {
  part: "SearchField",
  states: [
    { name: "Empty, with its key", Demo: () => <Search shortcut="/" /> },
    { name: "With text", Demo: () => <Search start="tools" /> },
    {
      name: "Long text",
      Demo: () => (
        <Search start="0x7f3c9d21e8b04a6f9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f60718293a4b5c6d7" />
      ),
    },
    { name: "Searching", Demo: () => <Search start="tools" busy /> },
    {
      name: "Small, with a placeholder",
      Demo: () => <Search size="sm" placeholder="Name, id or error" />,
    },
  ],
} satisfies GalleryPage;
