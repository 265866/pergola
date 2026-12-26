import { useTheme } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const { choice, mode } = useTheme();
  return (
    <p className="g-text">
      Choice: {choice}. On screen: {mode}.
    </p>
  );
}

export default { part: "useTheme", states: [{ name: "Values", Demo }] } satisfies GalleryPage;
