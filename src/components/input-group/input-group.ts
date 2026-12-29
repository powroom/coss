import "./input";
import "./textarea";
import "./theme.css";
import "./input-group.css";
import { defineSlot, watchRoots } from "./define-slot";

watchRoots("ui-input-group", (group) => {
  if (!group.hasAttribute("role")) group.setAttribute("role", "group");
});

defineSlot("coss-input-group-addon", "input-group-addon", {
  "data-align": "inline-start",
});
defineSlot("coss-input-group-text", "input-group-text");
