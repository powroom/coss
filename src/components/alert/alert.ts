import "./theme.css";
import "./alert.css";
import { defineSlot } from "./define-slot";

defineSlot("coss-alert", "alert", { role: "alert" });
defineSlot("coss-alert-title", "alert-title");
defineSlot("coss-alert-description", "alert-description");
defineSlot("coss-alert-action", "alert-action");
