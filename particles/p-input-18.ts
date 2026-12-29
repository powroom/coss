export function mount(root: HTMLElement) {
  const input = root.querySelector("input");
  const count = root.querySelector("ui-field-description span");
  const onInput = () => {
    if (input && count) count.textContent = String(14 - input.value.length);
  };
  input?.addEventListener("input", onInput);
  return () => input?.removeEventListener("input", onInput);
}
