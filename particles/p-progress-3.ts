export function mount(root: HTMLElement) {
  const bar = root.querySelector<
    HTMLElement & { format?: (value: number) => string }
  >("ui-progress");
  if (bar) bar.format = (value) => `${value} / 512`;
}
