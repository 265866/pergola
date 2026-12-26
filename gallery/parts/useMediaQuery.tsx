import { PHONE_QUERY, RAIL_QUERY, useMediaQuery } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const phone = useMediaQuery(PHONE_QUERY);
  const rail = useMediaQuery(RAIL_QUERY);
  return (
    <p className="g-text">
      Phone: {phone ? "yes" : "no"}. Room for a rail: {rail ? "yes" : "no"}.
    </p>
  );
}

export default { part: "useMediaQuery", states: [{ name: "Values", Demo }] } satisfies GalleryPage;
