import "@ui-sdk/web/command";
import "@ui-sdk/web/dialog";
import "./theme.css";
import "./scroll-area";
import "./command.css";
import { defineSlot, watchRoots } from "./define-slot";

defineSlot("coss-command-start-addon", "command-start-addon");
defineSlot("coss-command-panel", "command-panel");
defineSlot("coss-command-footer", "command-footer");

// Base UI removes a closed palette from the page, so it starts afresh every time: no text, the
// first command highlighted. UI SDK keeps it as it was left.
watchRoots("ui-command", (command) => {
  const dialog = command.closest("ui-dialog");
  dialog?.addEventListener("openchangecomplete", () => {
    if (dialog.open) return;
    command.query = "";
    command.value =
      command
        .querySelector("ui-command-item:not([disabled])")
        ?.getAttribute("value") ?? null;
  });
});
