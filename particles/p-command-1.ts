export function mount(root: HTMLElement) {
  const dialog = root.querySelector<HTMLElement & { open: boolean }>(
    "ui-dialog",
  );
  const command = root.querySelector<HTMLElement>("ui-command");
  if (!dialog) return;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "j" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      dialog.open = !dialog.open;
    }
  };
  document.addEventListener("keydown", onKeyDown);
  command?.addEventListener("action", () => {
    dialog.open = false;
  });
  return () => {
    document.removeEventListener("keydown", onKeyDown);
  };
}
