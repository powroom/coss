export function mount(root: HTMLElement) {
  const button = root.querySelector("ui-button");
  const icon = root.querySelector("button svg");
  const labels = root.querySelectorAll("button span span");
  let starred = false;
  button?.addEventListener("action", () => {
    starred = !starred;
    icon?.classList.toggle("fill-yellow-500", starred);
    icon?.classList.toggle("text-yellow-500", starred);
    if (labels[0]) labels[0].textContent = starred ? "Starred" : "Star";
    if (labels[1]) labels[1].textContent = starred ? "730" : "729";
  });
}
