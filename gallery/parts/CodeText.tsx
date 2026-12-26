import { CodeBlock, CodeSpans, CodeText } from "../../index";
import type { GalleryPage } from "../types";

const ID = "it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8j";
const PATH = "/srv/copies/2026/12/26/example/emulator/objects/pack";
const CONFIG = `port = 4600
name = "lookout"

[copies]
  folder  = "/srv/copies"   # two spaces, kept
  token   = "s3cr3t-value"
  exclude = ["*.tmp", "node_modules", "a/very/long/folder/name/that/does/not/fit/on/a/phone/at/all"]
`;

export default {
  part: "CodeText",
  states: [
    {
      name: "Wrapped, muted, and in a sentence",
      Demo: () => (
        <div className="g-column">
          <p className="g-text">
            <CodeText>{ID}</CodeText>
          </p>
          <p className="g-text">
            <CodeText muted>3a91c20</CodeText>, and{" "}
            <CodeText selectAll look="chip">
              bun install
            </CodeText>
          </p>
          <p className="g-text">
            <CodeSpans text="Set `port` in `config.toml`, not in a ` by itself. a != b => c" />
          </p>
        </div>
      ),
    },
    {
      name: "Cut in the middle, only where it does not fit",
      Demo: () => (
        <div className="g-column">
          <p className="g-text">
            <CodeText overflow="middle">{PATH}</CodeText>
          </p>
          <div className="g-column" style={{ maxWidth: 200 }}>
            <CodeText overflow="middle">{PATH}</CodeText>
            <CodeText overflow="middle">/srv/copies</CodeText>
          </div>
        </div>
      ),
    },
    {
      name: "Block, with its secret hidden",
      Demo: () => (
        <CodeBlock
          title="config.toml"
          code={CONFIG}
          redact={(code) => code.replace(/s3cr3t-\w+/g, "hidden")}
        />
      ),
    },
    {
      name: "Block that scrolls both ways, without a head",
      Demo: () => <CodeBlock code={CONFIG} copy={false} wrap={false} maxHeight={96} />,
    },
  ],
} satisfies GalleryPage;
