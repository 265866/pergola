import { renderToString } from "react-dom/server";
import { app } from "./fixture";

console.log(renderToString(app("?start&native")));
