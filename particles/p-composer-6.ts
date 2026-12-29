const SVG =
  'xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const SPARKLES =
  '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"></path><path d="M20 2v4"></path><path d="M22 4h-4"></path><circle cx="4" cy="20" r="2"></circle>';
const USER_ROUND =
  '<circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path>';
const USERS_ROUND =
  '<path d="M18 21a8 8 0 0 0-16 0"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"></path>';

const people = [
  { id: "alex", label: "Alex Morgan", kind: "person" },
  { id: "sam", label: "Sam Rivera", kind: "person" },
];
const teams = [
  { id: "design", label: "Design team", kind: "team" },
  { id: "engineering", label: "Engineering team", kind: "team" },
];
const actions = [
  { id: "summarize", label: "Summarize", type: "action" as const },
  { id: "rewrite", label: "Rewrite", type: "action" as const },
];

const iconOf = ({ kind, type }: { kind?: string; type?: string }): string =>
  type === "action" ? SPARKLES : kind === "team" ? USERS_ROUND : USER_ROUND;

export function mount(root: HTMLElement) {
  const composer = root.querySelector("coss-composer");
  const notice = root.querySelector("[data-notice]");
  if (!composer || !notice) return;

  composer.triggers = [
    { character: "@", items: [...people, ...teams] },
    { character: "/", items: actions },
  ];
  composer.renderItem = (item, el) => {
    el.innerHTML = `
      <svg class="size-4 opacity-80" ${SVG}>${iconOf(item)}</svg>
      <span class="truncate">${item.label}</span>
    `;
  };
  composer.renderToken = (token, el) => {
    el.insertAdjacentHTML(
      "afterbegin",
      `<span data-slot="composer-token-icon" aria-hidden="true"><svg ${SVG}>${iconOf(token)}</svg></span>`,
    );
  };
  composer.addEventListener("submit", () => {
    notice.textContent = `Sent: ${composer.text}`;
    composer.value = [];
  });
}
