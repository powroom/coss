const items: Record<string, { label: string; color: string }> = {
  completed: { label: "Completed", color: "bg-emerald-500" },
  "in-progress": { label: "In Progress", color: "bg-blue-500" },
  pending: { label: "Pending", color: "bg-amber-500" },
  cancelled: { label: "Cancelled", color: "bg-gray-500" },
  failed: { label: "Failed", color: "bg-red-500" },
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
      <span aria-hidden="true" class="size-2 rounded-full ${item.color}"></span>
      <span class="truncate">${item.label}</span>
    </span>`;
  });
}
