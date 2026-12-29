export function mount(root: HTMLElement) {
  const form = root.querySelector("form");
  const button = root.querySelector("ui-button");
  if (!form || !button) return;
  const items = [...root.querySelectorAll("ui-autocomplete-item")];
  form.addEventListener("submit", (event) => event.preventDefault());
  button.addEventListener("action", (event) => {
    // A press arrives before the browser checks the fields.
    if (!form.reportValidity()) return;
    // An autocomplete submits its text, so look up the item it names.
    const text = new FormData(form).get("item");
    const item = items.find((item) => item.textContent?.trim() === text);
    const wait = new Promise((resolve) => window.setTimeout(resolve, 800));
    event.detail.waitUntil(wait);
    wait.then(() =>
      window.alert(`Favorite item: ${item?.getAttribute("value") || text}`),
    );
  });
}
