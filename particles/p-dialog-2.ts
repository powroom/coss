export function mount(root: HTMLElement) {
  const dialog = root.querySelector("ui-dialog");
  root.querySelector("ui-menu")?.addEventListener("action", (event) => {
    if (event.detail.value === "open-dialog") dialog?.api.open();
  });
}
