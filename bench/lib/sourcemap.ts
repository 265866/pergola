const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const VALUE = new Map([...DIGITS].map((digit, index) => [digit, index]));

interface SourceMap {
  sources: (string | null)[];
  mappings: string;
}

/** Calls back with each run of output and the source it came from, or -1 for the bundler's own. */
function walk(code: string, map: SourceMap, visit: (text: string, source: number) => void): void {
  const lines = code.split("\n");
  let source = 0;
  map.mappings.split(";").forEach((line, row) => {
    const text = lines[row] ?? "";
    let column = 0;
    let from = 0;
    let owner = -1;
    for (const segment of line ? line.split(",") : []) {
      const fields: number[] = [];
      let shift = 0;
      let value = 0;
      for (const digit of segment) {
        const bits = VALUE.get(digit) ?? 0;
        value += (bits & 31) << shift;
        if (bits & 32) shift += 5;
        else {
          fields.push(value & 1 ? -(value >> 1) : value >> 1);
          value = 0;
          shift = 0;
        }
      }
      column += fields[0] ?? 0;
      if (column > from) visit(text.slice(from, column), owner);
      from = column;
      if (fields.length > 1) {
        source += fields[1] ?? 0;
        owner = source;
      } else owner = -1;
    }
    const end = row < lines.length - 1 ? `${text.slice(from)}\n` : text.slice(from);
    if (end) visit(end, owner);
  });
}

/** The output text of each source module. The sum of them is the whole output. */
export function textByModule(code: string, map: SourceMap): Map<string, string> {
  const parts = new Map<number, string[]>();
  let rows = map.mappings.split(";").length;
  walk(code, map, (text, source) => {
    const list = parts.get(source);
    if (list) list.push(text);
    else parts.set(source, [text]);
  });
  const rest: string[] = [];
  const lines = code.split("\n");
  for (; rows < lines.length; rows += 1) {
    rest.push(rows < lines.length - 1 ? `${lines[rows]}\n` : (lines[rows] ?? ""));
  }
  if (rest.length > 0) parts.set(-1, [...(parts.get(-1) ?? []), ...rest]);
  const named = new Map<string, string>();
  for (const [source, list] of parts) {
    const name = source < 0 ? "(bundler)" : (map.sources[source] ?? "(bundler)");
    named.set(name, (named.get(name) ?? "") + list.join(""));
  }
  return named;
}

/** How many characters of each module are marked 0 in `ran`, which has an entry per character. */
export function idleByModule(code: string, map: SourceMap, ran: Uint8Array): Map<string, number> {
  const idle = new Map<string, number>();
  let position = 0;
  walk(code, map, (text, source) => {
    const name = source < 0 ? "(bundler)" : (map.sources[source] ?? "(bundler)");
    let count = 0;
    for (let end = position + text.length; position < end; position += 1) {
      if (ran[position] === 0) count += 1;
    }
    if (count > 0) idle.set(name, (idle.get(name) ?? 0) + count);
  });
  return idle;
}

export type Owner = "pergola" | "base-ui" | "react" | "app" | "other";

const BASE_UI = /^(?:@base-ui|@floating-ui|reselect|tabbable|use-sync-external-store|@babel)/;

/** A short name for a module, and whose it is. */
export function identify(path: string): { module: string; owner: Owner } {
  const [, inside] = path.match(/.*node_modules\/(.+)$/) ?? [];
  if (inside === undefined) {
    const [, app] = path.match(/(?:^|\/)(apps\/.+)$/) ?? [];
    return app ? { module: app, owner: "app" } : { module: path, owner: "other" };
  }
  const module = inside.replace(/\.(?:tsx?|m?js)$/, "");
  if (module.startsWith("pergola/")) return { module: module.slice(8), owner: "pergola" };
  if (BASE_UI.test(module)) return { module, owner: "base-ui" };
  return { module, owner: /^(?:react|react-dom|scheduler)\//.test(module) ? "react" : "other" };
}
