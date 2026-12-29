import { matchRanges } from "@ui-sdk/core/text-match";

const people = [
  { id: "alex", label: "Alex Morgan", description: "Design" },
  { id: "sam", label: "Sam Rivera", description: "Engineering" },
  { id: "taylor", label: "Taylor Kim", description: "Product" },
];

const contains = (text: string, query: string): boolean =>
  !query || matchRanges(text, query, "contains").length > 0;

export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  const popup = root.querySelector("ui-popover-content");
  const searching = root.querySelector<HTMLElement>("coss-composer-status");
  if (!composer || !popup || !searching) return;

  const show = (status: "loading" | "ready", items: typeof people = []) => {
    searching.hidden = status === "ready";
    popup.ariaBusy = status === "loading" ? "true" : null;
    composer.triggers = [{ character: "@", items, filter: null, status }];
  };

  let search = 0;
  composer.addEventListener("querychange", (event) => {
    const query = event.detail.value?.text;
    window.clearTimeout(search);
    if (query === undefined) {
      show("ready");
      return;
    }
    show("loading");
    search = window.setTimeout(() => {
      const found = people.filter(
        (person) =>
          contains(person.label, query) || contains(person.description, query),
      );
      show("ready", found);
    }, 500);
  });
  composer.renderItem = (item, el) => {
    el.innerHTML = `<span class="min-w-0">
      <span class="block truncate">${item.label}</span>
      <span class="block truncate text-muted-foreground text-xs">
        ${item.description}
      </span>
    </span>`;
  };
  composer.addEventListener("submit", () => {
    composer.value = [];
  });
  show("ready");
}
