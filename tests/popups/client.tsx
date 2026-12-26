import { createRoot, hydrateRoot } from "react-dom/client";
import { app } from "./fixture";
import { scene } from "./scenes";

const root = document.getElementById("app");
if (!root) throw new Error("Missing application root");
const wanted = new URLSearchParams(location.search).get("scene");
if (wanted) createRoot(root).render(scene(wanted));
else if (root.hasChildNodes()) hydrateRoot(root, app(location.search));
else createRoot(root).render(app(location.search));
