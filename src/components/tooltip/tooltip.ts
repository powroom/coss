import "@ui-sdk/web/tooltip";
import "./theme.css";
import "./tooltip.css";
import { watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-tooltip-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
});

// Base UI closes a tooltip as the button goes down on its trigger, and keeps it closed until
// the pointer leaves. UI SDK waits for the click, which never comes when the press opens
// something over the trigger, like a select's list.
watchRoots("ui-tooltip-trigger", (el) => {
  el.addEventListener(
    "pointerdown",
    () => {
      const tooltip = el.closest("ui-tooltip");
      if (
        !tooltip ||
        tooltip.disabled ||
        tooltip.toggleable ||
        tooltip.closeOnPress === false
      )
        return;
      tooltip.open = false;
      tooltip.disabled = true;
      el.addEventListener("pointerleave", () => (tooltip.disabled = false), {
        once: true,
      });
    },
    { capture: true },
  );
});
