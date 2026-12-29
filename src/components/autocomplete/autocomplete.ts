import "@ui-sdk/web/autocomplete";
import "./theme.css";
import "./scroll-area";
import "./autocomplete.css";
import { defineSlot, watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-autocomplete-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");
});

// UI SDK turns spelling and capital letters off for the field, but not Safari's autocorrect.
watchRoots("ui-autocomplete-input input", (input) =>
  input.setAttribute("autocorrect", "off"),
);

// Two things Base UI does while typing: it drops the highlight, so the arrow keys start at the first
// match, and it closes the list when the field is emptied. With its openOnInputClick, written
// data-open-on-input-click here, a press on the field opens the list and emptying it does not close it.
watchRoots("ui-autocomplete", (el) => {
  const opensWhenEmpty = () =>
    el.matches("[data-open-on-input-click], [open-on-focus]");

  el.addEventListener("valuechange", (event) => {
    const { value, reason } = event.detail;
    if (reason !== "input-change") return;
    if (!el.hasAttribute("auto-highlight")) el.api.highlight(null);
    if (!value && !opensWhenEmpty()) el.api.close();
  });
  // UI SDK opens the list for every change of the text.
  el.addEventListener("openchange", (event) => {
    const { value, reason } = event.detail;
    if (value && reason === "input-change" && !el.value && !opensWhenEmpty())
      event.preventDefault();
  });
  el.addEventListener("click", (event) => {
    if (
      el.hasAttribute("data-open-on-input-click") &&
      (event.target as Element).matches("input")
    )
      el.api.open();
  });
});

defineSlot("coss-autocomplete-input-group", "autocomplete-input-group", {
  role: "group",
});
defineSlot("coss-autocomplete-start-addon", "autocomplete-start-addon");
