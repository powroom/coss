const items: Record<string, string> = {
  standard: "Standard Plan",
  pro: "Pro Plan",
  enterprise: "Enterprise Plan",
};

export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement>("ui-select");
  const value = root.querySelector("ui-select-value");
  if (!select || !value) return;
  select.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string | null }>).detail;
    const label = detail.value ? items[detail.value] : undefined;
    if (!label) return;
    value.innerHTML = `<span class="truncate">${label}</span>`;
  });
}
