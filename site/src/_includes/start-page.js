// The page shows first, then its module brings it to life: the markup already
// has the state it starts from. A page that was prerendered or opened in the
// background has no frame to wait for.
const { entry } = document.querySelector("[data-start-page]").dataset;
if (document.visibilityState === "visible") {
  await new Promise((shown) => {
    requestAnimationFrame(() => setTimeout(shown));
  });
}
await import(entry);
