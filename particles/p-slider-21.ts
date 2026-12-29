export function mount(root: HTMLElement) {
  const fields = root.querySelectorAll("ui-number-input");
  const reset = root.querySelector("ui-button");

  root.querySelectorAll("ui-slider").forEach((slider, index) => {
    const field = fields[index];
    slider.addEventListener("valuechange", (event) => {
      field.value = event.detail.value as number;
    });
    field.addEventListener("valuechange", (event) => {
      slider.value = event.detail.value ?? 0;
    });
    // A field left empty takes the slider's value.
    field.addEventListener("valuecommit", () => {
      field.value = slider.value as number;
    });
    reset?.addEventListener("click", () => {
      slider.value = 0;
      field.value = 0;
    });
  });
}
