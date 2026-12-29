import { matchRanges } from "@ui-sdk/core/text-match";

type Autocomplete = HTMLElement & { items: string[] };

// Limit results demo
const limit = 7;

const tags = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C#",
  "C++",
  "C",
  "Go",
  "Rust",
  "Ruby",
  "PHP",
  "Swift",
  "Kotlin",
  "Scala",
  "Elixir",
  "Haskell",
  "Dart",
  "Objective-C",
  "Julia",
  "R",
  "Perl",
  "Lua",
  "OCaml",
  "F#",
];

export function mount(root: HTMLElement) {
  const autocomplete = root.querySelector<Autocomplete>("ui-autocomplete");
  const status = root.querySelector("ui-autocomplete-status");
  if (!autocomplete || !status) return;

  const show = (text: string) => {
    const query = text.trim();
    const matches = query
      ? tags.filter((tag) => matchRanges(tag, query, "contains").length > 0)
      : tags;
    const more = matches.length - limit;
    autocomplete.items = matches.slice(0, limit);
    status.textContent =
      more > 0 ? `+${more} more (keep typing to narrow down)` : "";
  };

  show("");
  autocomplete.addEventListener("valuechange", (event) => {
    show((event as CustomEvent<{ value: string }>).detail.value);
  });
}
