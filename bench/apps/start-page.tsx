import { renderToString } from "react-dom/server";
import { App } from "./start";

/** Prints the page as it looks before its data comes, the way an app draws it at build time. */
process.stdout.write(renderToString(<App />));
