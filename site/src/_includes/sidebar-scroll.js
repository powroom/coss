// Runs right after the sidebar's markup, before the first paint: scrolls the
// sidebar to where the last page left it (client/chrome.ts).
try {
  document.currentScript.previousElementSibling.querySelector(
    "ui-scroll-area-viewport",
  ).scrollTop = Number(sessionStorage.getItem("sidebar-scroll"));
} catch {
  // Storage can be unavailable (private mode, sandboxed iframe).
}
