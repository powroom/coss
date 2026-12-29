export function mount(root: HTMLElement): () => void {
  const bar = root.querySelector<HTMLElement & { value: number }>(
    "ui-progress",
  );
  if (!bar) return () => {};
  let value = 20;
  const interval = window.setInterval(() => {
    value = Math.min(100, Math.round(value + Math.random() * 25));
    bar.value = value;
  }, 1000);
  return () => window.clearInterval(interval);
}
