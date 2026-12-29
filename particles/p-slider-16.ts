const labels = ["Awful", "Poor", "Okay", "Good", "Amazing"];

export function mount(root: HTMLElement) {
  const slider = root.querySelector<HTMLElement>("ui-slider");
  const label = root.querySelector<HTMLElement>("[data-rating-label]");
  if (!slider || !label) return;
  slider.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: number }>).detail;
    const current = Array.isArray(detail.value)
      ? detail.value[0]
      : detail.value;
    label.textContent = labels[current - 1] ?? "";
  });
}
