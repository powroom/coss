const people = [
  { id: "alex", label: "Alex Morgan" },
  { id: "sam", label: "Sam Rivera" },
];
const actions = [
  { id: "summarize", label: "Summarize", type: "action" as const },
  { id: "rewrite", label: "Rewrite", type: "action" as const },
];

export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  if (!composer) return;

  composer.triggers = [
    { character: "@", items: people },
    { character: "/", items: actions },
  ];
  composer.addEventListener("submit", () => {
    composer.value = [];
  });
}
