import { StrictMode, startTransition } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { fields, type Told } from "./fieldsApp";

const told: Told = { held: {}, sent: [], heard: [] };
Object.assign(window, { told });
const root = document.getElementById("root");
const app = <StrictMode>{fields(told)}</StrictMode>;
if (root && location.hash === "#fresh") createRoot(root).render(app);
else if (root) startTransition(() => void hydrateRoot(root, app));
