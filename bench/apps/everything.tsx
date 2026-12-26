import * as pergola from "pergola";
import { createRoot } from "react-dom/client";

// Holding the whole namespace keeps every export.
Object.assign(globalThis, { pergola, createRoot });
