const max = 1240;

function formatPrice(price: number) {
  return price === max
    ? `$${price.toLocaleString()}+`
    : `$${price.toLocaleString()}`;
}

export function mount(root: HTMLElement) {
  const slider = root.querySelector<HTMLElement>("ui-slider");
  const legend = root.querySelector<HTMLElement>("[data-price-legend]");
  if (!slider || !legend) return;
  slider.addEventListener("valuechange", (event) => {
    const values = (event as CustomEvent<{ value: number[] }>).detail.value;
    legend.textContent = `From ${formatPrice(values[0] ?? 5)} to ${formatPrice(values[1] ?? max)}`;
  });
}
