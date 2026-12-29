export function mount(root: HTMLElement) {
  const combobox = root.querySelector("ui-combobox");
  const button = root.querySelector("ui-combobox-trigger button");
  const text = button?.querySelector("span");
  if (!combobox || !button || !text) return;

  combobox.addEventListener("valuechange", (event) => {
    const item = root.querySelector(
      `ui-combobox-item[value="${event.detail.value}"]`,
    );
    text.textContent = item?.getAttribute("label") ?? "Select a fruit";
    button.toggleAttribute("data-placeholder", !item);
  });
}
