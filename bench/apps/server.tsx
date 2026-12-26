import { renderToStaticMarkup } from "react-dom/server";
import { AT, makeOverview } from "./shared/data";
import { OverviewPage } from "./shared/overview";
import { Shell } from "./shared/shell";

const now = () => AT;

/** Draws the overview to a string, as an app without Node or a browser does. */
function draw(rows: number): string {
  const poll = {
    data: makeOverview(rows),
    updatedAt: AT - 8000,
    refreshing: false,
    reload: () => {},
  };
  return renderToStaticMarkup(
    <Shell now={now}>
      <OverviewPage poll={poll} />
    </Shell>,
  );
}

Object.assign(globalThis, { draw });
