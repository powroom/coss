export function mount(root: HTMLElement) {
  const input = root.querySelector("ui-input");
  const field = root.querySelector("input");
  const addon = root.querySelector("[data-clear-addon]");
  const button = root.querySelector("ui-button");
  const onValueChange = () => {
    addon?.classList.toggle("hidden", !field?.value);
  };
  const onAction = () => {
    if (field) field.value = "";
    onValueChange();
    field?.focus();
  };
  input?.addEventListener("valuechange", onValueChange);
  field?.addEventListener("input", onValueChange);
  button?.addEventListener("action", onAction);
  return () => {
    input?.removeEventListener("valuechange", onValueChange);
    field?.removeEventListener("input", onValueChange);
    button?.removeEventListener("action", onAction);
  };
}
