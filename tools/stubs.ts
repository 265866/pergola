import { isBuilt, PARTS } from "../contract/parts";

/** Lists the parts that have a contract but no code. With `--release`, any of them is an error. */
const waiting: string[] = [];
for (const part of PARTS) if (!(await isBuilt(part))) waiting.push(`${part.group}  ${part.name}`);
console.log(`${PARTS.length - waiting.length} of ${PARTS.length} parts are built.`);
if (waiting.length > 0) {
  console.log(waiting.join("\n"));
  if (process.argv.includes("--release")) process.exit(1);
}
