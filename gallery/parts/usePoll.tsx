import { usePoll } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const items = usePoll({ key: "items", read: async () => ["example/tools"], every: 15_000 });
  return <p className="g-text">{items.loading ? "Loading" : items.data?.join(", ")}</p>;
}

export default { part: "usePoll", states: [{ name: "Reads a list", Demo }] } satisfies GalleryPage;
