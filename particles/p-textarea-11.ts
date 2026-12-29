export function mount(root: HTMLElement) {
  const field = root.querySelector("textarea");
  const count = root.querySelector("ui-field-description span");
  const onInput = () => {
    if (field && count) count.textContent = String(280 - field.value.length);
  };
  field?.addEventListener("input", onInput);
  return () => field?.removeEventListener("input", onInput);
}
