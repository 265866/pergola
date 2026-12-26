import { CodeBlock, CodeSpans, CodeText } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "CodeText",
  states: [
    {
      name: "Inline",
      Demo: () => (
        <div className="g-column">
          <CodeText>it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8j</CodeText>
          <CodeText look="chip">bun install</CodeText>
          <CodeText overflow="middle">
            /srv/copies/2026/12/26/example/emulator/objects/pack
          </CodeText>
          <CodeSpans text="Set `port` in `config.toml`." />
        </div>
      ),
    },
    {
      name: "Block",
      Demo: () => <CodeBlock title="config.toml" code={'port = 4600\nname = "lookout"\n'} />,
    },
  ],
} satisfies GalleryPage;
