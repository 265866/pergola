/** The benchmark's clock stands still unless a test moves it. 26 Dec 2026, 15:42:07 UTC. */
export const AT = Date.UTC(2026, 11, 26, 15, 42, 7);

export interface Item {
  name: string;
  status: "up" | "failing" | "gone";
  copiedAt: number;
  bytes: number;
}

export interface Overview {
  items: Item[];
  storage: number;
}

const WORDS = ["emulator", "tools", "tile-engine", "speech", "tiny-chat", "atlas", "parser"];
const SECOND = 1000;

/** The first ten were copied within the last minute, the rest up to two days ago. */
const age = (index: number) =>
  index < 10 ? (3 + index * 5) * SECOND : (45 + ((index * 397) % 2880) * 60) * SECOND;

/** The same rows every time. `changed` gives row 5 another size and status, as one new copy would. */
export function makeOverview(count: number, changed = 0): Overview {
  const items = Array.from({ length: count }, (_, index): Item => {
    const word = WORDS[index % WORDS.length];
    return {
      name: `${index % 3 ? "example" : "sample"}/${word}-${String(index).padStart(3, "0")}`,
      status: index % 23 === 4 ? "gone" : index % 11 === 7 ? "failing" : "up",
      copiedAt: AT - age(index),
      bytes: ((index * 7919 + 13) % 9973) * 104_729,
    };
  });
  const row = items[5];
  if (row && changed) {
    row.bytes += changed * 1_000_000;
    row.status = changed % 2 ? "failing" : "up";
  }
  return { items, storage: 61 };
}
