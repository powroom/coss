export function mount(root: HTMLElement) {
  const slider = root.querySelector<HTMLElement & { value: number }>(
    "ui-slider",
  );
  const label = root.querySelector<HTMLElement>("ui-field-label");
  const buttons = root.querySelectorAll("ui-button");
  const decrease = buttons[0];
  const increase = buttons[1];
  if (!slider || !label || !decrease || !increase) return;

  const sync = (value: number) => {
    label.textContent = `${value} credits/mo`;
    decrease.disabled = value === 0;
    increase.disabled = value === 200;
  };
  slider.addEventListener("valuechange", (event) => {
    sync((event as CustomEvent<{ value: number }>).detail.value);
  });
  decrease.addEventListener("click", () => {
    slider.value = Math.max(0, slider.value - 5);
    sync(slider.value);
  });
  increase.addEventListener("click", () => {
    slider.value = Math.min(200, slider.value + 5);
    sync(slider.value);
  });
}
