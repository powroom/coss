import "@ui-sdk/web/scroll-area";
import "./theme.css";
import "./scroll-area.css";
import { openAtTop, watchRoots } from "./define-slot";

watchRoots("ui-scroll-area-viewport", (viewport) => {
  const popup = viewport.closest<HTMLElement>(
    "ui-dialog, ui-alert-dialog, ui-drawer, ui-popover, ui-menu, ui-combobox, ui-autocomplete",
  );
  if (popup) openAtTop(popup, viewport);
});
