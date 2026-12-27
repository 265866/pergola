import { dirname, join } from "node:path";
import ts from "typescript-6";

/** Rules for the TypeScript in `src` that neither the compiler nor Biome can check. */
const ROOT = join(import.meta.dir, "..");
const problems: string[] = [];
const labels = new Map<string, string>();
let checked = 0;
/** What each file loads from other files of the library. */
const imports = new Map<string, string[]>();

/** The one folder that may ask the browser for the time. */
const CLOCK = "src/provider/";

/** Bun 1.3 takes a line that starts with this for a TypeScript statement, and leaves out the call. */
const LOST_CALL = "declare";

const files = new Set(await Array.fromAsync(new Bun.Glob("src/**/*.{ts,tsx}").scan(ROOT)));

/** Whether an import or export brings in anything but types. */
function loads(node: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
  if (ts.isExportDeclaration(node)) {
    if (node.isTypeOnly) return false;
    const { exportClause: clause } = node;
    return !clause || !ts.isNamedExports(clause) || clause.elements.some((one) => !one.isTypeOnly);
  }
  const { importClause: clause } = node;
  if (!clause) return true;
  if (clause.isTypeOnly) return false;
  const { namedBindings: names } = clause;
  if (clause.name || !names || ts.isNamespaceImport(names)) return true;
  return names.elements.some((one) => !one.isTypeOnly);
}

for (const file of files) {
  checked += 1;
  const source = ts.createSourceFile(
    file,
    await Bun.file(join(ROOT, file)).text(),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const report = (node: ts.Node, message: string) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    problems.push(`${file}:${line + 1}: ${message}`);
  };

  const visit = (node: ts.Node): void => {
    if (ts.isPropertySignature(node) && node.questionToken && node.type) {
      // An app with exactOptionalPropertyTypes could not pass a value that may be undefined.
      const last = ts.isUnionTypeNode(node.type) ? node.type.types : [node.type];
      const open = last.some(
        (type) =>
          type.kind === ts.SyntaxKind.UndefinedKeyword ||
          type.kind === ts.SyntaxKind.UnknownKeyword ||
          ts.isIndexedAccessTypeNode(type),
      );
      if (!open) report(node, `write "| undefined" after the type of ${node.name.getText()}`);
    }
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      const to = (node.moduleSpecifier as ts.StringLiteral).text;
      // Which of the ways to load a part late is for the build to say. The others hold less.
      const late = to.startsWith("#late/");
      const base = late ? to.replace("#late", "src/late/whole") : join(dirname(file), to);
      const next = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((one) => files.has(one));
      if (next && loads(node)) imports.set(file, [...(imports.get(file) ?? []), next]);
    }
    if (ts.isImportDeclaration(node)) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text;
      if (/\.(?:css|json)$/.test(from)) report(node, "a part never imports a stylesheet");
      if (/\.tsx?$/.test(from)) report(node, "import without the file extension");
      if (!/^(?:\.|#late\/|(?:react|react-dom)(?:\/|$))/.test(from)) {
        report(node, `${from} is not a dependency of the library`);
      }
    }
    if (ts.isPropertyAccessExpression(node) && node.getText() === "Date.now") {
      if (!file.startsWith(CLOCK)) report(node, "take the time from useNow() or a `now` argument");
    }
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      const name = node.expression.expression.getText();
      if (name === LOST_CALL)
        report(node, "Bun 1.3 leaves out a call to declare(). Give it another name");
    }
    if (ts.isNewExpression(node) && node.expression.getText() === "Date") {
      if (!node.arguments?.length) report(node, "take the time from useNow() or a `now` argument");
    }
    if (ts.isIdentifier(node) && node.text === "dangerouslySetInnerHTML") {
      report(node, "never set HTML from a string");
    }
    if (ts.isCallExpression(node) && node.expression.getText() === "fetch") {
      report(node, "the library never fetches");
    }
    if (ts.isJsxOpeningLikeElement(node)) {
      const { properties } = node.attributes;
      const key = properties.findIndex((one) => one.name?.getText() === "key");
      if (key > 0 && properties.slice(0, key).some(ts.isJsxSpreadAttribute)) {
        report(node, "write `key` before a spread, or the app's build warns of it");
      }
    }
    if (ts.isJsxOpeningLikeElement(node) && node.tagName.getText() === "style") {
      report(node, "a strict policy blocks style tags");
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "className") {
      const visitText = (part: ts.Node): void => {
        if (ts.isStringLiteralLike(part)) {
          for (const name of part.text.split(/\s+/).filter(Boolean)) {
            if (!name.startsWith("pg-")) report(part, `class "${name}" needs the pg- prefix`);
          }
        }
        ts.forEachChild(part, visitText);
      };
      if (node.initializer) visitText(node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  if (/^src\/provider\/labels\/(?!index)/.test(file)) {
    for (const [, key = ""] of source.text.matchAll(/^ {2}(\w+):/gm)) {
      const other = labels.get(key);
      if (other) problems.push(`${file}: the label "${key}" is also in ${other}`);
      labels.set(key, file);
    }
  }
}

/**
 * Files that import each other load in an order nobody chose, and one of them finds the other empty.
 * A bundle hides that. Bun's development server does not. An import of types alone loads nothing.
 */
function cycles(): string[] {
  const found: string[] = [];
  const done = new Set<string>();
  const visit = (file: string, path: readonly string[]): void => {
    const at = path.indexOf(file);
    if (at !== -1) found.push([...path.slice(at), file].join(" -> "));
    if (at !== -1 || done.has(file)) return;
    for (const next of imports.get(file) ?? []) visit(next, [...path, file]);
    done.add(file);
  };
  for (const file of imports.keys()) visit(file, []);
  return found;
}
for (const cycle of cycles()) problems.push(`these files import each other: ${cycle}`);

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${checked} source files: fine.`);
