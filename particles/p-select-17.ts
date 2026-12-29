const items: Record<string, { label: string; flag: string }> = {
  us: { label: "United States", flag: "\u{1F1FA}\u{1F1F8}" },
  ca: { label: "Canada", flag: "\u{1F1E8}\u{1F1E6}" },
  mx: { label: "Mexico", flag: "\u{1F1F2}\u{1F1FD}" },
  gb: { label: "United Kingdom", flag: "\u{1F1EC}\u{1F1E7}" },
  fr: { label: "France", flag: "\u{1F1EB}\u{1F1F7}" },
  de: { label: "Germany", flag: "\u{1F1E9}\u{1F1EA}" },
  cn: { label: "China", flag: "\u{1F1E8}\u{1F1F3}" },
  jp: { label: "Japan", flag: "\u{1F1EF}\u{1F1F5}" },
  in: { label: "India", flag: "\u{1F1EE}\u{1F1F3}" },
};

export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement>("ui-select");
  const value = root.querySelector("ui-select-value");
  if (!select || !value) return;
  select.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string | null }>).detail;
    const item = detail.value ? items[detail.value] : undefined;
    if (!item) return;
    value.innerHTML = `<span class="flex items-center gap-2">
      <span class="text-base leading-none">${item.flag}</span>
      <span class="truncate">${item.label}</span>
    </span>`;
  });
}
