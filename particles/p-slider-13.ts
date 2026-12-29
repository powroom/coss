const min = 0;

export function mount(root: HTMLElement) {
  const slider = root.querySelector("ui-slider");
  const [minField, maxField] = root.querySelectorAll("ui-number-input");
  if (!slider || !minField || !maxField) return;

  // Each field stops at the other one's value.
  const setLimits = ([from, to]: number[]) => {
    minField.max = to;
    maxField.min = from;
  };
  const showValues = ([from, to]: number[]) => {
    minField.value = from;
    maxField.value = to;
  };

  slider.addEventListener("valuechange", (event) => {
    const range = event.detail.value as number[];
    setLimits(range);
    showValues(range);
  });
  minField.addEventListener("valuechange", (event) => {
    const [, to] = slider.value as number[];
    const range = [Math.min(event.detail.value ?? min, to), to];
    slider.value = range;
    setLimits(range);
  });
  maxField.addEventListener("valuechange", (event) => {
    const [from] = slider.value as number[];
    const range = [from, Math.max(event.detail.value ?? min, from)];
    slider.value = range;
    setLimits(range);
  });
  // A field left empty takes the slider's value.
  for (const field of [minField, maxField]) {
    field.addEventListener("valuecommit", () =>
      showValues(slider.value as number[]),
    );
  }
}
