import { Breadcrumbs } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Breadcrumbs",
  states: [
    {
      name: "Pages",
      Demo: () => (
        <Breadcrumbs
          items={[
            { label: "Overview", href: "#overview" },
            { label: "example/tools", href: "#item" },
            { label: "A page with a rather long name that has to give way" },
          ]}
        />
      ),
    },
    {
      name: "A file path",
      Demo: () => (
        <Breadcrumbs
          look="path"
          copy="src/lib/color.ts"
          items={[
            { label: "src", href: "#src" },
            { label: "lib", href: "#lib" },
            { label: "color.ts" },
          ]}
        />
      ),
    },
  ],
} satisfies GalleryPage;
