export function mount(root: HTMLElement) {
  const field = root.querySelector("input");
  const text = root.querySelector("coss-input-group-text");
  const onInput = () => {
    if (field && text) text.textContent = `${field.value.length}/14`;
  };
  field?.addEventListener("input", onInput);
  return () => field?.removeEventListener("input", onInput);
}
