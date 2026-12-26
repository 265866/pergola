import { copyFile, cp, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const subject = resolve(Bun.argv[2] ?? ".");
// Replace one public export in a disposable copy. Each case must pass without its fault.
const faults = [
  [
    "dialog-trap-Tab",
    "Tab escapes",
    "Focus left on Tab",
    `if(typeof window!=="undefined")window.addEventListener("keydown",e=>{
     if(e.key==="Tab"){e.preventDefault();e.stopImmediatePropagation();document.activeElement.blur()}
   },true)`,
  ],
  [
    "speech-dialog",
    "Dialog has no name",
    "Virtual reader missed Editor",
    'export const Dialog=p=>createElement(api.Dialog,{...p,title:""})',
  ],
  [
    "unmount-dialog",
    "Scroll lock survives removal",
    "waitForFunction: Timeout",
    `export function Dialog(p){
     useEffect(()=>()=>{document.documentElement.style.overflow="hidden"},[]);
     return createElement(api.Dialog,p)
   }`,
  ],
  [
    "dialog-initial",
    "Initial focus lost",
    "Expected focus",
    "export const Dialog=p=>createElement(api.Dialog,{...p,initialFocus:undefined})",
  ],
  [
    "menu-disabled",
    "Blocked item enabled",
    "Missing disabled state",
    "export const Menu=p=>createElement(api.Menu,{...p,items:p.items.map(item=>({...item,disabledReason:undefined}))})",
  ],
  [
    "confirm-cancel",
    "Escape approves deletion",
    "Confirmation expected",
    "export const ConfirmDialog=p=>createElement(api.ConfirmDialog,{...p,onResult:()=>p.onResult(true)})",
  ],
  [
    "select-Enter",
    "Wrong option emitted",
    "Selected value expected",
    'export const Select=p=>createElement(api.Select,{...p,onChange:()=>p.onChange("2")})',
  ],
  [
    "combo-search",
    "Pick emitted twice",
    "First match expected",
    "export const Combobox=p=>createElement(api.Combobox,{...p,onChange:v=>{p.onChange(v);p.onChange(v)}})",
  ],
  [
    "dialog-controlled",
    "Wrong dismissal reason",
    "Close reasons expected",
    'export const Dialog=p=>createElement(api.Dialog,{...p,onClose:()=>p.onClose("outside")})',
  ],
  [
    "toast-action",
    "Undo silently ignored",
    "Toast action expected",
    "export const toast=p=>api.toast({...p,action:{...p.action,onSelect:()=>{}}})",
  ],
] as const;

async function probe(path: string, name: string) {
  const proc = Bun.spawn(
    [process.execPath, join(import.meta.dir, "run.ts"), "--checkout", path, "--only", name],
    {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, POPUP_REPORT: "" },
    },
  );
  const [code, log, errors] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  return { code, log: log + errors };
}
for (const [name, defect, message, patch] of faults) {
  const root = await mkdtemp(join(tmpdir(), "popup-fault-"));
  try {
    await cp(join(subject, "src"), join(root, "src"), { recursive: true });
    for (const file of await readdir(subject))
      if (/\.(?:tsx?|css)$/.test(file)) await copyFile(join(subject, file), join(root, file));
    await symlink(join(subject, "node_modules"), join(root, "node_modules"), "dir");
    const baseline = await probe(root, name);
    if (baseline.code !== 0 || !baseline.log.includes(`PASS ${name} `))
      throw new Error(`Baseline failed: ${baseline.log}`);
    const main = join(root, "index.ts");
    const original = await Bun.file(main).text();
    await Bun.write(
      main,
      `${original}\nimport {createElement,useEffect} from "react";import * as api from "./src";\n${patch}\n`,
    );
    const broken = await probe(root, name);
    const line = broken.log.split("\n").find((s) => s.startsWith(`FAIL ${name} `));
    if (broken.code !== 1 || !line?.includes(message))
      throw new Error(`${defect} escaped or failed for the wrong reason: ${broken.log}`);
    console.log(`CAUGHT ${defect}. Baseline passed. ${line}`);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
