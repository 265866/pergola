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

/** The other kinds of item: a note, a code, a link to another site and no action. */
export const MORE_NEEDS: readonly NeedsYouItem[] = [
  {
    id: "overdue:backup",
    severity: "overdue",
    category: "Backups",
    since: ago(26, "h"),
    title: "The nightly backup did not run",
    detail: "The last one is from Thursday.",
    action: { note: "Start the backup worker, then this goes away." },
  },
  {
    id: "waiting:reader",
    severity: "waiting",
    category: "Devices",
    since: ago(40, "min"),
    title: "A new reader asks to connect",
    code: "RD-7F3A-91C2-04BE-7F3A-91C2-04BE",
    action: {
      label: "Open the guide",
      shortLabel: "Guide",
      href: "https://example.com",
      external: true,
    },
  },
  { id: "waiting:name", severity: "waiting", title: "One item has no name yet" },
];
