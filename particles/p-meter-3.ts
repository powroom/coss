export function mount(root: HTMLElement) {
  const meter = root.querySelector<
    HTMLElement & { format?: (value: number) => string }
  >("ui-meter");
  if (meter) meter.format = (value) => `${value} / 5`;
}
