import { matchRanges } from "@ui-sdk/core/text-match";

const people = [
  { id: "alex", label: "Álex Morgan", description: "Design" },
  { id: "sam", label: "Sam Rivera", description: "Engineering" },
  { id: "taylor", label: "Taylor Kim", description: "Product" },
  { id: "jordan", label: "Jordan Lee", description: "Marketing" },
  { id: "casey", label: "Casey Chen", description: "Support" },
  { id: "morgan", label: "Morgan Davis", description: "Operations" },
  { id: "jamie", label: "Jamie Wilson", description: "Finance" },
  { id: "riley", label: "Riley Patel", description: "Research" },
];

export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  if (!composer) return;

  composer.triggers = [
    {
      character: "@",
      items: people,
      filter: (item, query) =>
        !query || matchRanges(item.label, query, "startsWith").length > 0,
    },
  ];
  composer.renderItem = (item, el) => {
    el.innerHTML = `<span class="flex min-w-0 flex-col">
      <span class="truncate">${item.label}</span>
      <span class="truncate text-muted-foreground text-xs">
        ${item.description}
      </span>
    </span>`;
  };
  composer.addEventListener("submit", () => {
    composer.value = [];
  });
}
