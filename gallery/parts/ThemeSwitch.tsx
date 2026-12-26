import { ThemeSwitch } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "ThemeSwitch",
  states: [
    { name: "Button, as in the sidebar", Demo: () => <ThemeSwitch /> },
    { name: "Icons", Demo: () => <ThemeSwitch look="icons" /> },
    { name: "Labels, as on a settings page", Demo: () => <ThemeSwitch look="labels" /> },
    {
      name: "Only dark and light",
      Demo: () => <ThemeSwitch look="labels" choices={["dark", "light"]} />,
    },
  ],
} satisfies GalleryPage;
