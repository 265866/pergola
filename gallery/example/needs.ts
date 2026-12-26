import type { NeedsYouItem } from "../../index";
import { ago } from "../data";

export const NEEDS: readonly NeedsYouItem[] = [
  {
    id: "gone:example/emulator",
    severity: "blocking",
    category: "Copies",
    since: ago(8, "h"),
    title: "example/emulator was taken down",
    detail: "Your copy from this morning is safe. New changes can't be saved.",
    action: { label: "Review", href: "/items/emulator" },
  },
  {
    id: "failing:sample/speech-small",
    severity: "at-risk",
    category: "Checks",
    since: ago(3, "d"),
    title: "sample/speech-small keeps failing",
    detail: "The last five checks got no answer.",
    action: { label: "Check again", shortLabel: "Check", run: async () => "It answered" },
  },
];
