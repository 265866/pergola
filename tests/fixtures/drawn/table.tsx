import { hydrateRoot } from "react-dom/client";
import { table } from "./tableApp";

const root = document.getElementById("root");
if (root) hydrateRoot(root, table);
