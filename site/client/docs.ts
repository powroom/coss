// The script of the docs pages: the site's own, and the active heading in the
// table of contents.
import "./chrome";

function initToc(): void {
  const tocRoot = document.querySelector<HTMLElement>("[data-docs-toc]");
  if (!tocRoot) return;
  const links = [
    ...tocRoot.querySelectorAll<HTMLAnchorElement>("a[href^='#']"),
  ];
  const ids = links.map((link) => link.getAttribute("href")?.slice(1) ?? "");
  let activeId: string | null = ids[0] ?? null;

  const apply = (): void => {
    for (const link of links) {
      const id = link.getAttribute("href")?.slice(1);
      link.dataset.active = String(id === activeId);
    }
  };
  apply();

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          activeId = entry.target.id;
          apply();
        }
      }
    },
    { rootMargin: "0% 0% -80% 0%" },
  );
  for (const id of ids) {
    const element = document.getElementById(id);
    if (element) observer.observe(element);
  }
}

initToc();
