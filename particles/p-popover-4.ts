export function mount(root: HTMLElement) {
  const group = root.querySelector("ui-checkbox-group");
  if (!group) return;
  const buttons = root.querySelectorAll<HTMLElementTagNameMap["ui-button"]>(
    "ui-popover-close ui-button",
  );
  const badge = buttons[1]?.querySelector("span");
  group.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string[] }>).detail;
    const selected = detail.value?.length ?? 0;
    if (badge) badge.textContent = String(selected);
    for (const button of buttons) button.disabled = selected === 0;
  });
}
