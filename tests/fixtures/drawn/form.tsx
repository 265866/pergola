import { hydrateRoot } from "react-dom/client";
import { Forms } from "./formApp";

/** Starts well, or badly in the way that the address names. */
const how = new URLSearchParams(location.search).get("how");
const root = document.getElementById("root") as HTMLElement;
if (how === "throws") throw new Error("It broke before it began");
if (how === "waits") await new Promise((go) => Object.assign(window, { go }));
if (how === "reports") reportError(new Error("The settings did not come"));
else hydrateRoot(root, <Forms crashes={how === "crashes"} />);
