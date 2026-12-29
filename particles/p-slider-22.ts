const prices = [
  80, 95, 110, 125, 130, 140, 145, 150, 155, 165, 175, 185, 195, 205, 215, 225,
  235, 245, 255, 260, 265, 270, 275, 280, 285, 290, 290, 295, 295, 295, 298,
  299, 300, 305, 310, 315, 320, 325, 330, 335, 340, 345, 350, 355, 360, 365,
  365, 375, 380, 385, 390, 395, 400, 405, 410, 415, 420, 425, 430, 435, 440,
  445, 450, 455, 460, 465, 470, 475, 480, 485, 490, 495, 495, 498, 499, 500,
  500, 500, 515, 530, 545, 560, 575, 590, 605, 620, 635, 650, 655, 660, 665,
  670, 675, 680, 685, 690, 695, 700, 700, 700, 700, 700, 700, 725, 750, 775,
  800, 815, 830, 845, 845, 845, 870, 875, 880, 885, 890, 895, 898, 900,
];
const min = Math.min(...prices);
const max = Math.max(...prices);
const tickCount = 40;
const priceStep = (max - min) / tickCount;

export function mount(root: HTMLElement) {
  const slider = root.querySelector("ui-slider");
  const [minField, maxField] = root.querySelectorAll("ui-number-input");
  const bars = root.querySelectorAll<HTMLElement>("[data-selected]");
  const button = root.querySelector<HTMLElement>("[data-count]");
  if (!slider || !minField || !maxField || !button) return;

  // Each field stops at the other one's value.
  const render = ([from, to]: number[]) => {
    minField.max = to;
    maxField.min = from;
    const count = prices.filter((price) => price >= from && price <= to).length;
    button.textContent = `Show ${count} items`;
    bars.forEach((bar, index) => {
      const start = min + index * priceStep;
      const inRange = start <= to && start + priceStep >= from;
      bar.dataset.selected = String(count > 0 && inRange);
    });
  };
  const showValues = ([from, to]: number[]) => {
    minField.value = from;
    maxField.value = to;
  };

  slider.addEventListener("valuechange", (event) => {
    const range = event.detail.value as number[];
    render(range);
    showValues(range);
  });
  minField.addEventListener("valuechange", (event) => {
    const [, to] = slider.value as number[];
    const range = [Math.min(event.detail.value ?? min, to), to];
    slider.value = range;
    render(range);
  });
  maxField.addEventListener("valuechange", (event) => {
    const [from] = slider.value as number[];
    const range = [from, Math.max(event.detail.value ?? min, from)];
    slider.value = range;
    render(range);
  });
  // A field left empty takes the slider's value.
  for (const field of [minField, maxField]) {
    field.addEventListener("valuecommit", () =>
      showValues(slider.value as number[]),
    );
  }
}
