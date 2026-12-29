const items: Record<string, { label: string; colors: string[] }> = {
  mono: { label: "Mono", colors: ["#18181B", "#A1A1AA", "#FAFAFA"] },
  porcelain: { label: "Porcelain", colors: ["#AA8F73", "#C8B79A", "#889FA3"] },
  ember: { label: "Ember", colors: ["#B94724", "#DB8649", "#EDD0A0"] },
  terra: { label: "Terra", colors: ["#A64F3C", "#C78F70", "#896577"] },
  rose: { label: "Rosé", colors: ["#9B3F60", "#C98693", "#E9B9A5"] },
  dusk: { label: "Dusk", colors: ["#BE835B", "#8E7C9F", "#6E97AE"] },
  orchard: { label: "Orchard", colors: ["#63794B", "#ADA66B", "#83A18A"] },
  petrol: { label: "Petrol", colors: ["#326A76", "#C97868", "#C9AD81"] },
  lagoon: { label: "Lagoon", colors: ["#247E92", "#4CAFA3", "#B6D8C7"] },
  borealis: { label: "Borealis", colors: ["#267F69", "#527FB8", "#9A83BF"] },
  cobalt: { label: "Cobalt", colors: ["#244E9A", "#607DA9", "#B5C9DD"] },
  iris: { label: "Iris", colors: ["#7361A3", "#AC87A5", "#DBC3CA"] },
};

export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement>("ui-select");
  const value = root.querySelector("ui-select-value");
  if (!select || !value) return;
  select.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string | null }>).detail;
    const item = detail.value ? items[detail.value] : undefined;
    if (!item) return;
    const dots = item.colors
      .map(
        (color) =>
          `<span class="size-4 rounded-full ring-1 ring-background" style="background-color: ${color}"></span>`,
      )
      .join("");
    value.innerHTML = `<span class="flex items-center gap-2">
      <span aria-hidden="true" class="flex shrink-0 -space-x-1">${dots}</span>
      <span class="truncate">${item.label}</span>
    </span>`;
  });
}
