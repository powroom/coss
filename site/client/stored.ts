// Runs the callback when a stored choice may have changed since this page read
// it: in another tab, or while the page was prerendered or kept for the back
// button.
export function onStoredChange(key: string, callback: () => void): void {
  window.addEventListener("storage", (event) => {
    if (event.key === key) callback();
  });
  document.addEventListener("prerenderingchange", callback);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) callback();
  });
}
