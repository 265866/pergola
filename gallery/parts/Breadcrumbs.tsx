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
            { label: "Copies" },
          ]}
        />
      ),
    },
    {
      name: "A long name gives way",
      Demo: () => (
        <div className="g-column">
          <Breadcrumbs
            items={[
              { label: "Overview", href: "#overview" },
              { label: "example/tools", href: "#item" },
              { label: "A page with a rather long name that has to give way to those before it" },
            ]}
          />
        </div>
      ),
    },
    {
      name: "A file path, which can be copied",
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
    {
      name: "A long path wraps",
      Demo: () => (
        <div className="g-column">
          <Breadcrumbs
            look="path"
            items={[
              { label: "packages", href: "#1" },
              { label: "interface", href: "#2" },
              { label: "components", href: "#3" },
              { label: "navigation", href: "#4" },
              {
                label: "a_file_with_a_long_name_and_no_place_to_break_in_it_anywhere.generated.ts",
              },
            ]}
          />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
