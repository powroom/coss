export function mount(root: HTMLElement) {
  const range = root.querySelector("ui-select");
  const pagination = root.querySelector("ui-pagination");
  if (!range || !pagination) return;
  range.addEventListener("valuechange", (event) => {
    pagination.page = Number(event.detail.value);
  });
  pagination.addEventListener("pagechange", (event) => {
    range.value = String(event.detail.value);
  });
}
