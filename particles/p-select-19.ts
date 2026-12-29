const items: Record<
  string,
  { label: string; initials: string; avatar: string }
> = {
  jenny: {
    label: "Jenny Hamilton",
    initials: "JH",
    avatar:
      "https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1?w=72&h=72&dpr=2&q=80",
  },
  paul: {
    label: "Paul Smith",
    initials: "PS",
    avatar:
      "https://images.unsplash.com/photo-1628157588553-5eeea00af15c?w=72&h=72&dpr=2&q=80",
  },
  luna: {
    label: "Luna Wyen",
    initials: "LW",
    avatar:
      "https://images.unsplash.com/photo-1655874819398-c6dfbec68ac7?w=72&h=72&dpr=2&q=80",
  },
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
      <ui-avatar class="[--avatar-size:--spacing(5)]">
        <img alt="${item.label}" src="${item.avatar}" />
        <ui-avatar-fallback>${item.initials}</ui-avatar-fallback>
      </ui-avatar>
      <span class="truncate">${item.label}</span>
    </span>`;
  });
}
