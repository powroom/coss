import "@ui-sdk/web/combobox";
import "./theme.css";
import "./scroll-area";
import "./combobox.css";
import { defineSlot, watchRoots } from "./define-slot";

// Base UI keeps a popup 5px from the viewport edges (its Positioner's
// collisionPadding defaults to 5, which coss leaves as is); UI SDK's
// default is 8. Mirror coss unless the markup sets collision-padding.
watchRoots("ui-combobox-content", (el) => {
  if (!el.hasAttribute("collision-padding"))
    el.setAttribute("collision-padding", "5");

  // coss draws the group's 1px border around the input and anchors the list to
  // the input. Here the border is the input's own, so the list starts 1px
  // further in; combobox.css takes both borders off its minimum width.
  if (
    el.matches(
      ":is(coss-combobox-input-group, :has(coss-combobox-input-group)) ~ *",
    )
  ) {
    if (!el.hasAttribute("side-offset")) el.setAttribute("side-offset", "3");
    if (!el.hasAttribute("align-offset")) el.setAttribute("align-offset", "1");
  }
});

// UI SDK turns spelling and capital letters off for the field, but not Safari's autocorrect.
watchRoots("ui-combobox-input input", (input) =>
  input.setAttribute("autocorrect", "off"),
);

// Base UI highlights the selected item when the list opens, and scrolls to it.
// UI SDK does so with auto-highlight="selected", which also highlights the first
// match while typing. coss does that only where auto-highlight is written, so
// elsewhere the attribute stays only while there is no text to match.
watchRoots("ui-combobox", (el) => {
  if (el.hasAttribute("auto-highlight")) {
    if (el.getAttribute("auto-highlight") === "")
      el.setAttribute("auto-highlight", "selected");
    return;
  }
  const highlightSelected = (on: boolean) => {
    if (on) el.setAttribute("auto-highlight", "selected");
    else el.removeAttribute("auto-highlight");
  };
  el.addEventListener("openchange", (event) => {
    const { value, reason } = event.detail;
    if (value && reason !== "input-change") highlightSelected(true);
  });
  el.addEventListener("querychange", (event) => {
    highlightSelected(!event.detail.value);
  });
});

// With the search input inside the popup, a button opens the list. Base UI then places the popup at
// the button, starts each search empty and gives focus back to the button, unless it already moved
// to another control. The button is a combobox to assistive technology, which reads the chosen value
// next to its label. UI SDK leaves these four to the page.
watchRoots("ui-combobox", (el) => {
  const content = el.querySelector("ui-combobox-content");
  const button = el.querySelector<HTMLButtonElement>(
    "ui-combobox-trigger button",
  );
  if (!content?.querySelector("ui-combobox-input") || !button) return;

  // The property takes an element too; its type only knows the attribute's selector.
  if (!content.hasAttribute("anchor"))
    Object.assign(content, { anchor: button });
  if (!button.hasAttribute("role")) button.setAttribute("role", "combobox");
  el.addEventListener("openchange", (event) => {
    if (event.detail.value) el.query = "";
  });
  el.addEventListener("openchangecomplete", (event) => {
    if (event.detail.value) return;
    // By the next frame the browser has moved focus itself, for the press and for the hidden popup.
    requestAnimationFrame(() => {
      const { activeElement } = el.getRootNode() as Document | ShadowRoot;
      const active = activeElement ?? document.activeElement;
      if (el.open || (active !== document.body && !content.contains(active)))
        return;
      button.focus({ preventScroll: true });
    });
  });
});

defineSlot("coss-combobox-input-group", "combobox-input-group", {
  role: "group",
});
defineSlot("coss-combobox-start-addon", "combobox-start-addon");
