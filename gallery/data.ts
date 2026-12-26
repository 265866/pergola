/** The gallery's clock stands still, so screenshots do not change. 26 Dec 2026, 15:42:07 UTC. */
const AT = Date.UTC(2026, 11, 26, 15, 42, 7);
export const NOW = () => AT;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A moment before (or, when negative, after) the gallery's clock. */
export const ago = (amount: number, unit: "s" | "min" | "h" | "d"): number =>
  AT - amount * { s: SECOND, min: MINUTE, h: HOUR, d: DAY }[unit];

export interface WatchedItem {
  name: string;
  kind: "repository" | "model";
  status: "up" | "failing" | "gone";
  copiedAt: number;
  bytes: number;
}

/** Invented. None of these exist. */
export const ITEMS: readonly WatchedItem[] = [
  {
    name: "example/emulator",
    kind: "repository",
    status: "gone",
    copiedAt: ago(8, "h"),
    bytes: 20_800_000,
  },
  {
    name: "example/tools",
    kind: "repository",
    status: "up",
    copiedAt: ago(2, "min"),
    bytes: 29_000_000,
  },
  {
    name: "sample/tile-engine",
    kind: "repository",
    status: "up",
    copiedAt: ago(2, "min"),
    bytes: 129_000,
  },
  {
    name: "sample/speech-small",
    kind: "model",
    status: "failing",
    copiedAt: ago(3, "d"),
    bytes: 1_100_000_000,
  },
  {
    name: "example/tiny-chat",
    kind: "model",
    status: "up",
    copiedAt: ago(2, "min"),
    bytes: 2_200_000_000,
  },
];
