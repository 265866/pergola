import { afterAll, afterEach, beforeAll } from "bun:test";
import { act } from "@testing-library/react";

/**
 * Stands in for the browser's channel, whose messages take real time and come in no order that a test
 * could choose. Here each one waits for `deliver`. `tabs.test.tsx` and the browser tests use the real one.
 */
export class Channel {
  static open: Channel[] = [];
  static waiting: { from: Channel; data: unknown }[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly name: string;
  constructor(name: string) {
    this.name = name;
    Channel.open.push(this);
  }
  postMessage(data: unknown) {
    Channel.waiting.push({ from: this, data: structuredClone(data) });
  }
  close() {
    Channel.open = Channel.open.filter((one) => one !== this);
  }
}

/** Hands over what waits, or only the first so many. */
export const deliver = (count = Number.POSITIVE_INFINITY) =>
  act(async () => {
    for (const { from, data } of Channel.waiting.splice(0, count)) {
      for (const one of Channel.open) {
        if (one !== from && one.name === from.name) one.onmessage?.({ data });
      }
    }
  });

/** Every test of the file uses the stand-in. */
export function pretendChannel(): void {
  const { BroadcastChannel: real } = globalThis;
  beforeAll(() => {
    Object.assign(globalThis, { BroadcastChannel: Channel });
  });
  afterEach(() => {
    Channel.open = [];
    Channel.waiting = [];
  });
  afterAll(() => {
    globalThis.BroadcastChannel = real;
  });
}
