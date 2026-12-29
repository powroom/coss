type Member = {
  value: string;
  label: string;
  initials: string;
  priority: string;
  weight: number;
  avatar: string;
};

const members: Member[] = [
  {
    value: "jenny",
    label: "Jenny Hamilton",
    initials: "JH",
    priority: "Highest",
    weight: 200,
    avatar:
      "https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1?w=72&h=72&dpr=2&q=80",
  },
  {
    value: "paul",
    label: "Paul Smith",
    initials: "PS",
    priority: "Medium",
    weight: 100,
    avatar:
      "https://images.unsplash.com/photo-1628157588553-5eeea00af15c?w=72&h=72&dpr=2&q=80",
  },
  {
    value: "luna",
    label: "Luna Wyen",
    initials: "LW",
    priority: "High",
    weight: 150,
    avatar:
      "https://images.unsplash.com/photo-1655874819398-c6dfbec68ac7?w=72&h=72&dpr=2&q=80",
  },
  {
    value: "alex",
    label: "Alex Chen",
    initials: "AC",
    priority: "Low",
    weight: 100,
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=72&h=72&dpr=2&q=80",
  },
  {
    value: "sarah",
    label: "Sarah Johnson",
    initials: "SJ",
    priority: "Medium",
    weight: 50,
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=72&h=72&dpr=2&q=80",
  },
  {
    value: "emma",
    label: "Emma Davis",
    initials: "ED",
    priority: "Lowest",
    weight: 100,
    avatar:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=72&h=72&dpr=2&q=80",
  },
];

const xIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;

export function mount(root: HTMLElement) {
  const combobox = root.querySelector<
    HTMLElement & { value: string[]; open: boolean }
  >("ui-combobox");
  const list = root.querySelector<HTMLUListElement>("ul");
  if (!combobox || !list) return;

  const render = (values: string[]) => {
    list.replaceChildren();
    for (const value of values) {
      const member = members.find((entry) => entry.value === value);
      if (!member) continue;
      const li = document.createElement("li");
      li.className =
        "flex items-center gap-2 rounded-lg border border-input p-1 ps-2 text-base sm:text-sm";
      li.innerHTML = `
        <ui-avatar class="[--avatar-size:--spacing(5)]">
          <img alt="${member.label}" src="${member.avatar}" />
          <ui-avatar-fallback>${member.initials}</ui-avatar-fallback>
        </ui-avatar>
        <span class="truncate font-medium">${member.label}</span>
        <coss-badge class="ms-auto" data-variant="outline">
          ${member.priority}
        </coss-badge>
        <span class="text-muted-foreground tabular-nums">
          ${member.weight}%
        </span>
        <ui-button>
          <button
            data-variant="ghost"
            data-size="icon-xs"
            aria-label="Remove ${member.label}"
            data-remove="${member.value}"
          >
            ${xIcon}
          </button>
        </ui-button>
      `;
      list.append(li);
    }
  };

  combobox.addEventListener("valuechange", (event) => {
    const detail = (event as CustomEvent<{ value: string[] }>).detail;
    render(detail.value);
    combobox.open = false;
  });
  list.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-remove]",
    );
    const remove = target?.getAttribute("data-remove");
    if (!remove) return;
    const current = Array.isArray(combobox.value) ? combobox.value : [];
    const next = current.filter((value) => value !== remove);
    combobox.value = next;
    render(next);
  });
}
