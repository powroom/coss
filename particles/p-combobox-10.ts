export function mount(root: HTMLElement) {
  const combobox = root.querySelector("ui-combobox");
  const text = root.querySelector("ui-combobox-trigger span");
  if (!combobox || !text) return;

  combobox.addEventListener("valuechange", (event) => {
    const item = root.querySelector(
      `ui-combobox-item[value="${event.detail.value}"]`,
    );
    text.textContent = item?.getAttribute("label") ?? "Select country";
  });
}
