import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  type DateStyle,
  dayKey,
  type FormatSettings,
  formatAge,
  formatAges,
  formatBytes,
  formatCompact,
  formatCount,
  formatDate,
  formatDuration,
  formatLocalDay,
  formatMoney,
  formatNumber,
  formatPercent,
  formatWords,
  NO_VALUE,
  PergolaProvider,
  parseMoney,
  toTime,
  useFormat,
} from "../../../index";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const COAST: FormatSettings = { locale: "en-US", timeZone: "America/Los_Angeles" };
const UTC: FormatSettings = { locale: "en-US", timeZone: "UTC" };
const at = (iso: string) => Date.parse(iso);

/** Runs with no `Intl` at all, as on a server without one. */
function withoutIntl<T>(run: () => T): T {
  const kept = globalThis.Intl;
  Reflect.deleteProperty(globalThis, "Intl");
  try {
    return run();
  } finally {
    globalThis.Intl = kept;
  }
}

test("a missing or unreadable value is a dash, never zero", () => {
  for (const value of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(formatNumber(value)).toBe(NO_VALUE);
    expect(formatCompact(value)).toBe(NO_VALUE);
    expect(formatBytes(value)).toBe(NO_VALUE);
    expect(formatPercent(value)).toBe(NO_VALUE);
    expect(formatMoney(value)).toBe(NO_VALUE);
    expect(formatDuration(value)).toBe(NO_VALUE);
    expect(formatAge(value, 0)).toBe(NO_VALUE);
    expect(formatDate(value, "short", { settings: UTC })).toBe(NO_VALUE);
  }
  expect(formatAge("soon", 0)).toBe(NO_VALUE);
  expect(formatAge(0, Number.NaN)).toBe(NO_VALUE);
  expect(formatDate(new Date("no"), "full")).toBe(NO_VALUE);
  expect(dayKey("no")).toBe(NO_VALUE);
  expect(formatCount(Number.NaN, "item")).toBe(`${NO_VALUE} items`);
});

describe("numbers", () => {
  test.each([
    [0, "0"],
    [-0, "0"],
    [999, "999"],
    [1000, "1,000"],
    [1_234_567, "1,234,567"],
    [-1_234_567, "−1,234,567"],
    [1234.5, "1,234.5"],
    [0.1 + 0.2, "0.3"],
    [0.0001234, "0.000123"],
    [1e21, "1,000,000,000,000,000,000,000"],
  ])("%p is %p", (value, text) => expect(formatNumber(value)).toBe(text));

  test("digits fix the decimals, and a rounded zero has no sign", () => {
    expect(formatNumber(1234.5, { digits: 2 })).toBe("1,234.50");
    expect(formatNumber(1234.5, { digits: 0 })).toBe("1,235");
    expect(formatNumber(-0.001, { digits: 2 })).toBe("0.00");
  });

  test("a bigint keeps every digit", () => {
    expect(formatNumber(123_456_789_012_345_678_901n)).toBe("123,456,789,012,345,678,901");
    expect(formatNumber(-5n, { digits: 2 })).toBe("−5.00");
  });

  test.each([
    [undefined, "1,234,567.5"],
    ["en-US", "1,234,567.5"],
    ["de-DE", "1.234.567,5"],
    ["de-CH", "1’234’567.5"],
    ["fr-FR", "1\u202f234\u202f567,5"],
    ["pt-BR", "1.234.567,5"],
    ["pt-PT", "1\u00a0234\u00a0567,5"],
    ["es-MX", "1,234,567.5"],
    ["zh-Hant-TW", "1,234,567.5"],
    ["ja", "1,234,567.5"],
  ])("in %p it is %p, as the browser would write it", (locale, text) => {
    expect(formatNumber(1_234_567.5, { settings: { locale } })).toBe(text);
    if (!locale) return;
    // Engines differ on which apostrophe Swiss numbers take.
    const native = new Intl.NumberFormat(locale).format(1_234_567.5).replace(/'/g, "’");
    expect(native).toBe(text);
  });

  test.each([
    [0, "0"],
    [999, "999"],
    [999.6, "1K"],
    [1000, "1K"],
    [1_234_567, "1.2M"],
    [12_345, "12.3K"],
    [99_960, "100K"],
    [999_499, "999K"],
    [999_960, "1M"],
    [-1_234_567, "−1.2M"],
    [1.5e15, "1,500T"],
  ])("compact %p is %p", (value, text) => expect(formatCompact(value)).toBe(text));

  test("counts agree with their word", () => {
    expect(formatCount(1, "item")).toBe("1 item");
    expect(formatCount(0, "item")).toBe("0 items");
    expect(formatCount(1200, "item")).toBe("1,200 items");
    expect(formatCount(2, "copy", "copies")).toBe("2 copies");
    expect(formatCount(1.5, "hour")).toBe("1.5 hours");
  });

  test.each([
    [0, "0 B", "0 B"],
    [999, "999 B", "999 B"],
    [1000, "1.0 kB", "1,000 B"],
    [1023, "1.0 kB", "1,023 B"],
    [1024, "1.0 kB", "1.0 KB"],
    [129_000, "129 kB", "126 KB"],
    [999_960, "1.0 MB", "977 KB"],
    [1_047_000, "1.0 MB", "1.0 MB"],
    [20_800_000, "20.8 MB", "19.8 MB"],
    [29_000_000, "29.0 MB", "27.7 MB"],
    [2_200_000_000, "2.2 GB", "2.0 GB"],
    [-20_800_000, "−20.8 MB", "−19.8 MB"],
  ])("%p bytes are %p, or %p by 1024", (bytes, decimal, binary) => {
    expect(formatBytes(bytes)).toBe(decimal);
    expect(formatBytes(bytes, { byteUnit: "binary" })).toBe(binary);
  });
});

describe("shares", () => {
  test.each([
    [0, "0%"],
    [1, "100%"],
    [0.5, "50%"],
    [0.07, "7%"],
    [0.29, "29%"],
    [0.1234, "12.3%"],
    [0.0004, "0.04%"],
    [0.00001, "<0.01%"],
    [1e-300, "<0.01%"],
    [0.9996, "99.96%"],
    [0.99999, ">99.99%"],
    [1 - Number.EPSILON, ">99.99%"],
    [1.234, "123.4%"],
    [1.00001, ">100%"],
    [-0.123, "−12.3%"],
    [-0.00001, ">−0.01%"],
  ])("%p is %p", (share, text) => expect(formatPercent(share)).toBe(text));

  test("with fixed digits, the limits follow them", () => {
    expect(formatPercent(0.5, { digits: 2 })).toBe("50.00%");
    expect(formatPercent(0.004, { digits: 0 })).toBe("<1%");
    expect(formatPercent(0.996, { digits: 0 })).toBe(">99%");
    expect(formatPercent(0.285, { digits: 0 })).toBe("29%");
  });

  test("uptime rounds down, so 100% means no downtime", () => {
    const uptime = (share: number, digits?: number) =>
      formatPercent(share, { rounding: "down", digits });
    expect(uptime(1)).toBe("100%");
    expect(uptime(0.9999)).toBe("99.9%");
    expect(uptime(0.99999, 2)).toBe("99.99%");
    expect(uptime(1 - Number.EPSILON)).toBe(">99.99%");
    // These come out a hair low in binary, and must not lose a whole step.
    expect(uptime(0.29)).toBe("29%");
    expect(uptime(0.0435, 2)).toBe("4.35%");
  });

  test("it never rounds a share up to all or down to nothing", () => {
    for (let step = 1; step < 5000; step += 1) {
      for (const share of [step / 5000, 1 - step ** -3, step ** -4]) {
        if (share === 0 || share === 1) continue;
        for (const digits of [undefined, 0, 1, 2, 3]) {
          for (const rounding of ["nearest", "down"] as const) {
            const text = formatPercent(share, { digits, rounding });
            expect(text).not.toMatch(/^(?:0(?:\.0+)?|100(?:\.0+)?)%$/);
          }
        }
      }
    }
  });
});

describe("money", () => {
  test.each([
    [123_450, "$1,234.50"],
    [-123_450, "−$1,234.50"],
    [0, "$0.00"],
    [5, "$0.05"],
    [-0.4, "$0.00"],
  ])("%p cents are %p", (cents, text) => expect(formatMoney(cents)).toBe(text));

  test("whole amounts can leave out the cents, and others never do", () => {
    expect(formatMoney(120_000, { whole: true })).toBe("$1,200");
    expect(formatMoney(120_050, { whole: true })).toBe("$1,200.50");
    expect(formatMoney(120_050, { symbol: "€", settings: { locale: "de" } })).toBe("€1.200,50");
  });

  test.each([
    ["$1,234.50", 123_450],
    ["1234.5", 123_450],
    [" 12 ", 1200],
    [".5", 50],
    ["5.", 500],
    ["-$3", -300],
    ["$-3", -300],
    ["−$1,234.50", -123_450],
    ["€7", 700],
    ["-0", 0],
    ["0.29", 29],
  ])("reads %p as %p", (text, cents) => expect(parseMoney(text)).toBe(cents));

  test.each([
    "",
    "$",
    ".",
    "-",
    "abc",
    "1,50",
    "1,2345",
    "12,34,567",
    "1.234",
    "1e5",
    "--1",
    "-$-1",
    "1 000",
    "5 dollars",
    "99999999999999999",
  ])("does not guess at %p", (text) => expect(parseMoney(text)).toBeNull());

  test("reads back what it writes", () => {
    for (const cents of [0, 1, 99, 100, 101, 99_999, 100_000, -2_500_001]) {
      expect(parseMoney(formatMoney(cents))).toBe(cents);
    }
  });
});

describe("lengths of time", () => {
  test.each([
    [0, "0 ms"],
    [0.4, "<1 ms"],
    [450, "450 ms"],
    [999.9, "999 ms"],
    [1000, "1s"],
    [1450, "1.4s"],
    [9999, "9.9s"],
    [10_900, "10s"],
    [208_000, "3m 28s"],
    [HOUR, "1h"],
    [HOUR + 5 * SECOND, "1h"],
    [6 * DAY + 9 * HOUR + 59 * MINUTE, "6d 9h"],
    [-208_000, "−3m 28s"],
  ])("%p is %p", (length, text) => expect(formatDuration(length)).toBe(text));

  test("shows as many units as asked, in words if asked", () => {
    const length = DAY + 5 * MINUTE + SECOND;
    expect(formatDuration(length, { parts: 1 })).toBe("1d");
    expect(formatDuration(length, { parts: 3 })).toBe("1d 5m");
    expect(formatDuration(208_000, { style: "long" })).toBe("3 minutes 28 seconds");
    expect(formatDuration(HOUR + MINUTE, { style: "long" })).toBe("1 hour 1 minute");
    expect(formatDuration(1, { style: "long" })).toBe("1 millisecond");
  });
});

describe("ages", () => {
  const now = at("2026-06-04T22:42:07Z");
  test.each([
    [0, "just now", "now"],
    [4999, "just now", "now"],
    [5 * SECOND, "5 s ago", "5 s"],
    [59_999, "59 s ago", "59 s"],
    [MINUTE, "1 min ago", "1 min"],
    [HOUR - 1, "59 min ago", "59 min"],
    [HOUR, "1 h ago", "1 h"],
    [DAY - 1, "23 h ago", "23 h"],
    [DAY, "1 d ago", "1 d"],
    [1200 * DAY, "1,200 d ago", "1,200 d"],
    [-2 * SECOND, "just now", "now"],
    [-2001, "in 2 s", "2 s"],
    [-40 * MINUTE, "in 40 min", "40 min"],
    [-(2 * DAY + 18 * HOUR), "in 2 d", "2 d"],
  ])("%p ms ago reads %p, or %p", (past, long, bare) => {
    expect(formatAge(now - past, now)).toBe(long);
    expect(formatAge(now - past, now, "bare")).toBe(bare);
  });

  const ages = (...past: (number | null)[]) =>
    formatAges(
      past.map((one) => (one === null ? null : now - one)),
      now,
      COAST,
    );

  test("rows that differ stay as they are, and so do equal moments", () => {
    expect(ages(MINUTE, 2 * MINUTE, null, null)).toEqual(["1 min ago", "2 min ago", "–", "–"]);
    expect(ages(HOUR, HOUR)).toEqual(["1 h ago", "1 h ago"]);
  });

  test("neighbors that would read the same gain their clock time", () => {
    expect(ages(5 * MINUTE, 2 * HOUR, 2 * HOUR + 9 * MINUTE, DAY)).toEqual([
      "5 min ago",
      "2 h ago, 1:42 PM",
      "2 h ago, 1:33 PM",
      "1 d ago",
    ]);
  });

  test("within one minute they gain seconds", () => {
    expect(ages(MINUTE + 1000, MINUTE + 3000)).toEqual([
      "1 min ago, 3:41:06 PM",
      "1 min ago, 3:41:04 PM",
    ]);
  });

  test("after a week they are dates", () => {
    expect(ages(8 * DAY, 8 * DAY + HOUR, 400 * DAY)).toEqual([
      "May 27, 3:42 PM",
      "May 27, 2:42 PM",
      "Apr 30, 2025",
    ]);
  });

  test("the hour that repeats in autumn is told apart by its zone", () => {
    const first = at("2026-11-01T08:30:00Z");
    expect(formatAges([first + HOUR, first], first + 3 * DAY + 2 * HOUR, COAST)).toEqual([
      "3 d ago, 1:30:00 AM PST",
      "3 d ago, 1:30:00 AM PDT",
    ]);
  });
});

describe("dates", () => {
  const time = at("2025-06-04T22:42:07Z");
  const later = at("2025-12-01T00:00:00Z");
  const all = (settings: FormatSettings, now?: number) =>
    (["time", "seconds", "day", "short", "full", "key"] satisfies DateStyle[]).map((style) =>
      formatDate(time, style, { now, settings }),
    );

  test("every form, in a zone", () => {
    expect(all(COAST, later)).toEqual([
      "3:42 PM",
      "3:42:07 PM",
      "Jun 4",
      "Jun 4, 3:42 PM",
      "Wednesday, June 4, 2025 at 3:42:07 PM PDT",
      "2025-06-04",
    ]);
  });

  test("only plain spaces, because engines disagree on them", () => {
    for (const locale of ["en-US", "fr-FR", "de-DE", "ja-JP"]) {
      for (const text of all({ ...COAST, locale })) expect(text).not.toMatch(/[\u00a0\u202f]/);
    }
  });

  test("a 24-hour clock writes midnight as 00, and a 12-hour one as 12", () => {
    const midnight = at("2025-06-04T00:05:00Z");
    const clock = (locale: string, hour12: boolean) =>
      formatDate(midnight, "time", { settings: { locale, timeZone: "UTC", hour12 } });
    expect(clock("en-US", false)).toBe("00:05");
    expect(clock("en-US", true)).toBe("12:05 AM");
    expect(clock("ja-JP", true)).toContain("12:05");
  });

  test("the year shows in another year, judged in the app's zone", () => {
    const eve = at("2026-01-01T03:00:00Z");
    const newYear = at("2026-01-01T09:00:00Z");
    expect(formatDate(eve, "day", { now: newYear, settings: COAST })).toBe("Dec 31, 2025");
    expect(formatDate(eve, "short", { now: newYear, settings: COAST })).toBe(
      "Dec 31, 2025, 7:00 PM",
    );
    expect(formatDate(eve, "day", { now: newYear, settings: UTC })).toBe("Jan 1");
  });

  test("without now the year always shows", () => {
    expect(formatDate(time, "day", { settings: COAST })).toBe("Jun 4, 2025");
  });

  test("clocks going forward and back", () => {
    const clock = (iso: string) => formatDate(iso, "full", { settings: COAST });
    expect(clock("2026-03-08T09:59:59Z")).toContain("1:59:59 AM PST");
    expect(clock("2026-03-08T10:00:00Z")).toContain("3:00:00 AM PDT");
    expect(clock("2026-11-01T08:30:00Z")).toContain("1:30:00 AM PDT");
    expect(clock("2026-11-01T09:30:00Z")).toContain("1:30:00 AM PST");
  });

  test("a day has the date of its zone, also when it is 23 or 25 hours long", () => {
    expect(dayKey("2026-06-05T06:59:59Z", COAST)).toBe("2026-06-04");
    expect(dayKey("2026-06-05T07:00:00Z", COAST)).toBe("2026-06-05");
    expect(dayKey("2026-03-09T06:59:59Z", COAST)).toBe("2026-03-08");
    expect(dayKey("2026-03-09T07:00:00Z", COAST)).toBe("2026-03-09");
    expect(dayKey("2026-11-02T07:59:59Z", COAST)).toBe("2026-11-01");
    expect(dayKey("2026-11-02T08:00:00Z", COAST)).toBe("2026-11-02");
    expect(dayKey("2026-06-04T12:00:00Z", { timeZone: "Pacific/Kiritimati" })).toBe("2026-06-05");
    expect(dayKey("2026-06-04T12:00:00Z", { ...COAST, locale: "ar-EG" })).toBe("2026-06-04");
  });

  test("an unknown zone is an error, not a wrong time", () => {
    expect(() => formatDate(time, "time", { settings: { timeZone: "Mars/Base" } })).toThrow();
  });

  test("a date without a time never moves", () => {
    const now = at("2026-06-04T12:00:00Z");
    for (const timeZone of ["Pacific/Kiritimati", "UTC", "Pacific/Pago_Pago"]) {
      const options = { now, settings: { locale: "en-US", timeZone } };
      expect(formatLocalDay("2026-06-04", options)).toBe("Jun 4");
      expect(formatLocalDay("2024-02-29", options)).toBe("Feb 29, 2024");
    }
    for (const day of ["2026-02-29", "2026-13-01", "2026-6-4", "2026-06-04T00:00Z", ""]) {
      expect(formatLocalDay(day, { now })).toBe(NO_VALUE);
    }
  });
});

describe("reading a moment", () => {
  test.each([
    ["2026-06-04T22:42:07Z", "2026-06-04T22:42:07.000Z"],
    ["2026-06-04T22:42:07.123456789Z", "2026-06-04T22:42:07.123Z"],
    ["2026-06-04 22:42:07+00:00", "2026-06-04T22:42:07.000Z"],
    ["2026-06-04T22:42-07:00", "2026-06-05T05:42:00.000Z"],
    ["2026-06-04T22:42:07+0530", "2026-06-04T17:12:07.000Z"],
    ["2026-06-04T22:42:07.5+02", "2026-06-04T20:42:07.500Z"],
    ["2026-06-04", "2026-06-04T00:00:00.000Z"],
    ["2026-12-31T24:00:00Z", "2027-01-01T00:00:00.000Z"],
    ["0099-01-01T00:00:00Z", "0099-01-01T00:00:00.000Z"],
  ])("%p", (text, iso) => expect(new Date(toTime(text) ?? 0).toISOString()).toBe(iso));

  test("a time without a zone is local, as in JavaScript", () => {
    const text = "2026-06-04T22:42:07";
    expect(toTime(text)).toBe(new Date(text).getTime());
  });

  test("numbers and dates", () => {
    expect(toTime(0)).toBe(0);
    expect(toTime(new Date(5))).toBe(5);
  });

  test.each([
    "",
    "1",
    "yesterday",
    "06/04/2026",
    "2026-02-30",
    "2026-06-04T25:00Z",
    "2026-06-04T10:60Z",
    Number.NaN,
    9e15,
    new Date("no"),
  ])("%p is nothing", (value) => expect(toTime(value)).toBeNull());
});

describe("without Intl", () => {
  const time = at("2025-06-04T22:42:07Z");

  test("only dates change, and they say that they are in UTC", () => {
    withoutIntl(() => {
      expect(formatNumber(1_234_567.5, { settings: { locale: "de" } })).toBe("1.234.567,5");
      expect(formatAge(0, HOUR)).toBe("1 h ago");
      expect(formatDate(time, "time", { settings: COAST })).toBe("10:42 PM UTC");
      expect(formatDate(time, "short", { now: time, settings: UTC })).toBe("Jun 4, 10:42 PM");
      expect(formatDate(time, "day")).toBe("Jun 4, 2025 UTC");
      expect(formatDate(time, "seconds", { settings: { ...UTC, hour12: false } })).toBe("22:42:07");
      expect(formatDate(time, "full")).toBe("Wednesday, June 4, 2025 at 10:42:07 PM UTC");
      expect(formatLocalDay("2025-06-04", { now: time, settings: COAST })).toBe("Jun 4");
      expect(dayKey(time, COAST)).toBe("2025-06-04");
      expect(formatAges([time, time - MINUTE], time + 2 * HOUR + MINUTE)).toEqual([
        "2 h ago, 10:42 PM UTC",
        "2 h ago, 10:41 PM UTC",
      ]);
    });
  });

  test("dateText writes every date, days without a time included", () => {
    const zone = (hours: number): FormatSettings => ({
      dateText: (moment, style) => {
        const iso = new Date(moment + hours * HOUR).toISOString();
        return style === "key" ? iso.slice(0, 10) : `${style} ${iso.slice(5, 16)}`;
      },
    });
    withoutIntl(() => {
      expect(formatDate(time, "short", { settings: zone(-7) })).toBe("short 06-04T15:42");
      expect(dayKey("2025-06-05T03:00:00Z", zone(-7))).toBe("2025-06-04");
      expect(formatAges([time, time - 1000], time + HOUR + 1000, zone(-7))[0]).toBe(
        "1 h ago, seconds 06-04T15:42",
      );
      for (const hours of [-12, -7, 0, 12, 13, 14]) {
        expect(formatLocalDay("2025-06-04", { settings: zone(hours) })).toStartWith("day 06-04");
      }
    });
  });
});

test("words from a name", () => {
  expect(formatWords("last_checked_at")).toBe("last checked at");
  expect(formatWords("_HTTP__500 ")).toBe("HTTP 500");
});

test("useFormat gives the provider's settings and clock", () => {
  function Shown() {
    const format = useFormat();
    const now = at("2026-06-04T22:42:07Z");
    return (
      <>
        {[
          format.number(1234.5, 2),
          format.compact(1234),
          format.count(2, "item"),
          format.bytes(2048),
          format.percent(0.5),
          format.money(-150),
          format.duration(90_000, 1),
          format.age(now - HOUR),
          format.date(now, "short"),
        ].join(" | ")}
      </>
    );
  }
  const html = renderToStaticMarkup(
    <PergolaProvider {...COAST} byteUnit="binary" now={() => at("2026-06-04T22:42:07Z")}>
      <Shown />
    </PergolaProvider>,
  );
  expect(html).toBe(
    "1,234.50 | 1.2K | 2 items | 2.0 KB | 50% | −$1.50 | 1m | 1 h ago | Jun 4, 3:42 PM",
  );
});

test("an age in days is grouped as a number is", () => {
  for (const days of [8, 999, 1000, 12_345, 1_234_567]) {
    expect(formatAge(0, days * 86_400_000, "bare")).toBe(`${formatNumber(days)} d`);
  }
});
