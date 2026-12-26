import { watch } from "node:fs";
import { join } from "node:path";
import { buildGallery, serveGallery } from "./build";

const root = join(import.meta.dir, "..");
const outdir = join(root, "dist/gallery");
await buildGallery(outdir);
const server = serveGallery(outdir, Number(process.env.PORT ?? 4600));
console.log(`Gallery: ${server.url}`);

let timer: Timer | undefined;
const rebuild = () => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await buildGallery(outdir);
      console.log("Built again. Reload the page.");
    } catch (error) {
      console.error(error);
    }
  }, 100);
};
for (const folder of ["src", "gallery"]) watch(join(root, folder), { recursive: true }, rebuild);
for (const file of ["theme.css", "base.css", "styles.css"]) watch(join(root, file), rebuild);
