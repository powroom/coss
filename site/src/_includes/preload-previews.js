// Previews style their shadow roots from the coss-wc stylesheet: a <link> in
// the Declarative Shadow DOM for the default variant, a fetched base sheet for
// the CSS variant. The variant is a choice kept in this browser, so the file it
// needs is preloaded here.
try {
  const { tailwindSheet, cssSheet } = document.currentScript.dataset;
  const config = JSON.parse(localStorage.getItem("config") ?? "{}");
  const link = document.createElement("link");
  link.rel = "preload";
  if (config.cssVariant === "css") {
    link.as = "fetch";
    link.crossOrigin = "anonymous";
    link.href = cssSheet;
  } else {
    link.as = "style";
    link.href = tailwindSheet;
  }
  document.head.append(link);
} catch {
  // Storage can be unavailable (private mode, sandboxed iframe).
}
