import { readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import postcss, { type AtRule, type Container, type Rule } from "postcss";
import { GROUPS } from "../contract/parts";

/** Holds every stylesheet to the rules in AGENTS.md. Prints each break with its place. */
const ROOT = join(import.meta.dir, "..");
const WIDTHS = new Set(["767.98px", "768px", "1023.98px", "1024px", "1191.98px", "1192px"]);
const ELEMENTS_ALLOWED = new Set(["base.css", "prose.css"]);
const COLORS_ALLOWED = new Set(["theme.css"]);
const LAYERLESS = new Set(["layers.css", "styles.css"]);

const problems: string[] = [];
const defined = new Set<string>();
const used: { name: string; file: string; line: number }[] = [];
/** Which folder styles each class, so two groups can never fight over one. */
const owners = new Map<string, string>();

const files = ["layers.css", "theme.css", "base.css", "prose.css", "shadcn.css", "styles.css"];
for (const { folder } of Object.values(GROUPS)) {
  const names = (await readdir(join(ROOT, "src", folder))).filter((name) => name.endsWith(".css"));
  const index = await Bun.file(join(ROOT, "src", folder, "index.css")).text();
  for (const name of names) {
    files.push(`src/${folder}/${name}`);
    if (name !== "index.css" && index.split(`"./${name}"`).length !== 2) {
      problems.push(`src/${folder}/index.css: import ${name} exactly once`);
    }
  }
}

const inLayer = (node: Rule | AtRule): boolean => {
  let parent = node.parent as Container | undefined;
  while (parent && parent.type !== "root") {
    if (parent.type === "atrule") {
      const rule = parent as unknown as AtRule;
      if (rule.name === "layer" && rule.params === "pergola") return true;
    }
    parent = parent.parent as Container | undefined;
  }
  return false;
};

for (const file of files) {
  const root = postcss.parse(await Bun.file(join(ROOT, file)).text(), { from: file });
  const report = (line: number | undefined, message: string) =>
    problems.push(`${file}:${line ?? 0}: ${message}`);
  const folder = dirname(relative("src", file));

  root.walkAtRules((rule) => {
    const line = rule.source?.start?.line;
    if (rule.name === "keyframes" && !rule.params.startsWith("pg-")) {
      report(line, `name the animation "pg-${rule.params}"`);
    }
    if (rule.name === "media") {
      for (const [, width] of rule.params.matchAll(/(?:min|max)-width:\s*([\d.]+px)/g)) {
        if (!WIDTHS.has(width ?? "")) report(line, `${width} is not one of the breakpoints`);
      }
    }
    if (rule.name === "container" && !rule.params.startsWith("pg-")) {
      report(line, "name the container, so an app's own containers do not match");
    }
    if (rule.name === "import" && !file.endsWith("index.css") && file !== "styles.css") {
      report(line, "only an index.css imports");
    }
  });

  root.walkRules((rule) => {
    const line = rule.source?.start?.line;
    if (rule.parent?.type === "atrule" && (rule.parent as AtRule).name === "keyframes") return;
    if (!LAYERLESS.has(file) && !inLayer(rule)) report(line, "put every rule in @layer pergola");
    for (const selector of rule.selectors) {
      if (/#[\w-]/.test(selector)) report(line, `no ids in selectors: ${selector}`);
      if (selector.includes(":has(")) {
        report(
          line,
          `no :has(), which Chromium checks with every text that comes or goes: ${selector}`,
        );
      }
      const bare = selector.replace(/\[[^\]]*\]|"[^"]*"/g, "");
      for (const [, name = ""] of bare.matchAll(/\.([\w-]+)/g)) {
        if (!name.startsWith("pg-")) {
          report(line, `.${name} needs the pg- prefix`);
        }
      }
      const elements = bare.replace(/::?[\w-]+/g, "").match(/(?<![\w.-])[a-z][\w-]*(?![\w-]*\()/g);
      if (elements && !ELEMENTS_ALLOWED.has(file)) {
        report(line, `style a class, not an element: ${selector}`);
      }
      const subject = bare
        .replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "")
        .split(/[\s>+~]+/)
        .at(-1);
      for (const [, name = ""] of (subject ?? "").matchAll(/\.([\w-]+)/g)) {
        if (name === "pg-icon") continue;
        const owner = owners.get(name);
        if (owner !== undefined && owner !== folder) {
          report(line, `.${name} belongs to ${owner}`);
        }
        owners.set(name, folder);
      }
    }
  });

  root.walkDecls((declaration) => {
    const { prop, value } = declaration;
    const line = declaration.source?.start?.line;
    if (declaration.important) report(line, "no !important: the layer order settles who wins");
    if (prop.startsWith("--pg-")) defined.add(prop);
    else if (prop.startsWith("--") && file !== "shadcn.css") report(line, `${prop} needs --pg-`);
    for (const [, name = ""] of value.matchAll(/var\(\s*(--pg-[\w-]+)/g)) {
      used.push({ name, file, line: line ?? 0 });
    }
    if (
      !COLORS_ALLOWED.has(file) &&
      /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab)a?\(/i.test(value)
    ) {
      report(line, `use a token instead of the color in "${prop}: ${value}"`);
    }
    if (prop === "font-size" && !/^(?:var\(--pg-fs-|inherit$|[\d.]+em$)/.test(value)) {
      report(line, `use a type size token instead of ${value}`);
    }
    if (prop === "z-index" && !/var\(--pg-z-|^-?[0-3]$/.test(value)) {
      report(line, `use a --pg-z- token instead of ${value}`);
    }
    if (/url\(/.test(value)) report(line, "no files: the library makes no requests");
  });
}

for (const { name, file, line } of used) {
  if (!defined.has(name)) problems.push(`${file}:${line}: ${name} is not defined`);
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `${files.length} stylesheets, ${owners.size} classes, ${defined.size} variables: fine.`,
);
