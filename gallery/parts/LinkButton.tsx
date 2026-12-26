import { IconDownload, LinkButton } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "LinkButton",
  states: [
    {
      name: "Looks like a button",
      Demo: () => (
        <div className="g-row">
          <LinkButton href="#review" variant="primary">
            Review
          </LinkButton>
          <LinkButton href="#open">Open</LinkButton>
          <LinkButton href="#log" size="sm" arrow>
            All requests
          </LinkButton>
        </div>
      ),
    },
    {
      name: "New tab, download",
      Demo: () => (
        <div className="g-row">
          <LinkButton href="https://example.com/" external>
            Open the site
          </LinkButton>
          <LinkButton href="/backup.zip" download="backup.zip" icon={<IconDownload size={14} />}>
            Download
          </LinkButton>
        </div>
      ),
    },
    {
      name: "As text",
      Demo: () => (
        <p className="g-text">
          Nothing is watched yet.{" "}
          <LinkButton href="#add" variant="link">
            Add the first item
          </LinkButton>
          , or read{" "}
          <LinkButton href="https://example.com/" variant="link" external>
            the guide
          </LinkButton>
          .
        </p>
      ),
    },
    {
      name: "Disabled, with a reason",
      Demo: () => (
        <LinkButton href="#older" disabledReason="This is the oldest page.">
          Older
        </LinkButton>
      ),
    },
  ],
} satisfies GalleryPage;
