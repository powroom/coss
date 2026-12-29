export function mount(root: HTMLElement) {
  const meter = root.querySelector<
    HTMLElement & { format?: Intl.NumberFormatOptions }
  >("ui-meter");
  if (meter) meter.format = { style: "decimal" };
}
