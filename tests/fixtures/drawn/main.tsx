import { hydrateRoot } from "react-dom/client";
import { app } from "./app";

const root = document.getElementById("root");
if (root) hydrateRoot(root, app);
