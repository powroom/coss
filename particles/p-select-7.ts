const labels: Record<string, string> = {
  cpp: "C++",
  csharp: "C#",
  go: "Go",
  java: "Java",
  javascript: "JavaScript",
  php: "PHP",
  python: "Python",
  rust: "Rust",
  swift: "Swift",
  typescript: "TypeScript",
};

function renderValue(value: string[]) {
  if (value.length === 0) {
    return "Select languages\u2026";
  }
  const first = value[0] ? (labels[value[0]] ?? "") : "";
  const more = value.length > 1 ? ` (+${value.length - 1} more)` : "";
  return first + more;
}

export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement>("ui-select");
  const value = root.querySelector("ui-select-value");
  if (!select || !value) return;
  select.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string[] }>).detail;
    value.textContent = renderValue(detail.value);
  });
}
