const items: Record<string, { label: string; description: string }> = {
  next: { label: "Next.js", description: "npx create-next-app" },
  vite: { label: "Vite", description: "npm create vite@latest" },
  astro: { label: "Astro", description: "npm create astro@latest" },
  remix: { label: "Remix", description: "npx create-remix" },
};

export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement>("ui-select");
  const value = root.querySelector("ui-select-value");
  if (!select || !value) return;
  select.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string | null }>).detail;
    const item = detail.value ? items[detail.value] : undefined;
    if (!item) return;
    value.innerHTML = `<span class="flex flex-col">
      <span class="truncate">${item.label}</span>
      <span class="truncate text-muted-foreground text-xs">
        ${item.description}
      </span>
    </span>`;
  });
}
