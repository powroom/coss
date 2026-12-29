import "@ui-sdk/web/hover-card";
import "./theme.css";
import "./preview-card.css";
import { watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-hover-card-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
});
