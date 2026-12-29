import "./theme.css";
import "./breadcrumb.css";
import { defineSlot } from "./define-slot";

defineSlot("coss-breadcrumb-page", "breadcrumb-page", {
  "aria-current": "page",
});
defineSlot("coss-breadcrumb-ellipsis", "breadcrumb-ellipsis", {
  role: "presentation",
  "aria-hidden": "true",
});
