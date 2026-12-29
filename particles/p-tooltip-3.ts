export function mount(root: HTMLElement) {
  const tooltip = root.querySelector("ui-tooltip");
  const content = root.querySelector("ui-tooltip-content");
  if (!tooltip || !content) return;
  tooltip.addEventListener("payloadchange", (event) => {
    const detail = (event as CustomEvent<{ value: string | undefined }>).detail;
    content.textContent = detail.value ?? "";
  });
}
