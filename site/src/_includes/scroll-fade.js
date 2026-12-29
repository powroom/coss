// Runs right after a column of the docs page, before the first paint: gives the
// fade of its scroll area the distances UI SDK measures later. A page without
// headings has no right column.
{
  const area =
    document.currentScript.previousElementSibling.querySelector(
      "ui-scroll-area",
    );
  if (area) {
    const { clientHeight, scrollHeight, scrollTop } = area.firstElementChild;
    area.style.setProperty("--scroll-area-overflow-y-start", `${scrollTop}px`);
    area.style.setProperty(
      "--scroll-area-overflow-y-end",
      `${scrollHeight - clientHeight - scrollTop}px`,
    );
  }
}
