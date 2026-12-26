import { createRoot, hydrateRoot } from "react-dom/client";
import { app } from "./fixture";

const root = document.getElementById("app");
if (!root) throw new Error("Missing application root");
if (root.hasChildNodes()) hydrateRoot(root, app(location.search));
else createRoot(root).render(app(location.search));
