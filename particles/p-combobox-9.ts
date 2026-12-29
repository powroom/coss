export function mount(root: HTMLElement) {
  const combobox = root.querySelector("ui-combobox");
  const input = root.querySelector<HTMLInputElement>("ui-combobox-input input");
  if (!combobox || !input) return;
  // The placeholder shows only while nothing is chosen.
  combobox.addEventListener("valuechange", (event) => {
    input.placeholder = (event.detail.value as string[]).length
      ? ""
      : "Select a item...";
  });
}
