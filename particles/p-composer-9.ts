export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  const notice = root.querySelector("[data-notice]");
  if (!composer || !notice) return;

  composer.addEventListener("submit", () => {
    notice.textContent = `Sent: ${composer.text}`;
    composer.value = [];
  });
  root.querySelector("[data-notice-button]")?.addEventListener("click", () => {
    notice.textContent = "Add an attachment";
  });
}
