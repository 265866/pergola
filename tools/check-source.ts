import { join } from "node:path";
import ts from "typescript-6";

/** Rules for the TypeScript in `src` that neither the compiler nor Biome can check. */
const ROOT = join(import.meta.dir, "..");
const problems: string[] = [];
const labels = new Map<string, string>();
let checked = 0;

/** The one folder that may ask the browser for the time. */
const CLOCK = "src/provider/";

for await (const file of new Bun.Glob("src/**/*.{ts,tsx}").scan(ROOT)) {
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
    if (ts.isImportDeclaration(node)) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text;
      if (/\.(?:css|json)$/.test(from)) report(node, "a part never imports a stylesheet");
      if (/\.tsx?$/.test(from)) report(node, "import without the file extension");
      if (!from.startsWith(".") && !/^(?:react|react-dom|@base-ui\/react)(?:\/|$)/.test(from)) {
        report(node, `${from} is not a dependency of the library`);
      }
    }
    if (ts.isPropertyAccessExpression(node) && node.getText() === "Date.now") {
      if (!file.startsWith(CLOCK)) report(node, "take the time from useNow() or a `now` argument");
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

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${checked} source files: fine.`);
