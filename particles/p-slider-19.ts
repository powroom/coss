const min = 0;

export function mount(root: HTMLElement) {
  const slider = root.querySelector("ui-slider");
  const field = root.querySelector("ui-number-input");
  if (!slider || !field) return;

  slider.addEventListener("valuechange", (event) => {
    field.value = event.detail.value as number;
  });
  field.addEventListener("valuechange", (event) => {
    slider.value = event.detail.value ?? min;
  });
  // A field left empty takes the slider's value.
  field.addEventListener("valuecommit", () => {
    field.value = slider.value as number;
  });
}
