const requirements = [
  { regex: /.{8,}/, text: "At least 8 characters" },
  { regex: /[0-9]/, text: "At least 1 number" },
  { regex: /[a-z]/, text: "At least 1 lowercase letter" },
  { regex: /[A-Z]/, text: "At least 1 uppercase letter" },
];
const colors = [
  "bg-border",
  "bg-red-500",
  "bg-orange-500",
  "bg-amber-500",
  "bg-emerald-500",
];

export function mount(root: HTMLElement) {
  const field = root.querySelector("input");
  const barWrap = root.querySelector('[role="progressbar"]');
  const bar = root.querySelector("[data-bar]") as HTMLElement | null;
  const description = root.querySelector("p");
  const items = root.querySelectorAll("li");
  const toggle = root.querySelector("ui-button");
  const inner = root.querySelector("ui-button button");
  const eye = root.querySelector('[data-icon="eye"]');
  const eyeOff = root.querySelector('[data-icon="eye-off"]');

  const onInput = () => {
    const value = field?.value ?? "";
    const met = requirements.map((req) => req.regex.test(value));
    const score = met.filter(Boolean).length;
    barWrap?.setAttribute("aria-valuenow", String(score));
    if (bar) {
      bar.style.width = `${(score / 4) * 100}%`;
      bar.classList.remove(...colors);
      bar.classList.add(colors[score] ?? "bg-border");
    }
    const label =
      score === 0
        ? "Enter a password"
        : score <= 2
          ? "Weak password"
          : score === 3
            ? "Medium password"
            : "Strong password";
    if (description) description.textContent = `${label}. Must contain:`;
    items.forEach((item, index) => {
      item
        .querySelector('[data-icon="check"]')
        ?.classList.toggle("hidden", !met[index]);
      item
        .querySelector('[data-icon="x"]')
        ?.classList.toggle("hidden", met[index]);
      const text = item.querySelector("span");
      if (text) {
        text.classList.toggle("text-success-foreground", met[index]);
        text.classList.toggle("text-muted-foreground", !met[index]);
        const sr = text.querySelector(".sr-only");
        if (sr)
          sr.textContent = met[index]
            ? " - Requirement met"
            : " - Requirement not met";
      }
    });
  };
  const onToggle = () => {
    if (!field || !inner) return;
    const show = field.type === "password";
    field.type = show ? "text" : "password";
    inner.setAttribute("aria-label", show ? "Hide password" : "Show password");
    eye?.classList.toggle("hidden", show);
    eyeOff?.classList.toggle("hidden", !show);
  };
  field?.addEventListener("input", onInput);
  toggle?.addEventListener("action", onToggle);
  return () => {
    field?.removeEventListener("input", onInput);
    toggle?.removeEventListener("action", onToggle);
  };
}
