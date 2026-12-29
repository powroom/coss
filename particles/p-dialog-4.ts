export function mount(root: HTMLElement) {
  const dialog = root.querySelector("ui-dialog");
  const confirm = root.querySelector("ui-alert-dialog");
  const message = root.querySelector("textarea");
  if (!dialog || !confirm || !message) return;

  dialog.addEventListener("openchange", (event) => {
    if (event.detail.value || !message.value) return;
    event.preventDefault();
    confirm.open = true;
  });

  // Closing the dialog closes the one inside it too.
  const close = () => {
    message.value = "";
    dialog.open = false;
  };
  root.querySelector("[data-send]")?.addEventListener("click", close);
  root.querySelector("[data-discard]")?.addEventListener("click", close);
}
