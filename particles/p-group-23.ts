type Member = {
  value: string;
  label: string;
  initials: string;
  avatar: string;
};

const members: Member[] = [
  {
    value: "alex-chen",
    label: "Alex Chen",
    initials: "AC",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&h=64&fit=crop&crop=faces",
  },
  {
    value: "sarah-johnson",
    label: "Sarah Johnson",
    initials: "SJ",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=64&h=64&fit=crop&crop=faces",
  },
  {
    value: "marcus-williams",
    label: "Marcus Williams",
    initials: "MW",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=64&h=64&fit=crop&crop=faces",
  },
  {
    value: "emma-davis",
    label: "Emma Davis",
    initials: "ED",
    avatar:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=64&h=64&fit=crop&crop=faces",
  },
  {
    value: "james-miller",
    label: "James Miller",
    initials: "JM",
    avatar:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=64&h=64&fit=crop&crop=faces",
  },
];

const chevrons = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevrons-up-down -me-1!" aria-hidden="true"><path d="m7 15 5 5 5-5"></path><path d="m7 9 5-5 5 5"></path></svg>`;

export function mount(root: HTMLElement) {
  const combobox = root.querySelector("ui-combobox");
  const button = root.querySelector("ui-combobox-trigger button");
  const remove = root.querySelector("ui-button");
  if (!combobox || !button || !remove) return;

  const render = (values: string[]) => {
    if (values.length === 0) {
      button.classList.add("justify-between");
      button.innerHTML = `Select${chevrons}`;
      return;
    }
    button.classList.remove("justify-between");
    const first = members.find((member) => member.value === values[0]);
    if (!first) return;
    const remaining = values.length - 1;
    const more =
      remaining > 0
        ? `<coss-badge class="tabular-nums" data-variant="secondary">+${remaining}</coss-badge>`
        : "";
    button.innerHTML = `<div class="flex items-center gap-2">
      <ui-avatar class="[--avatar-size:--spacing(5)]">
        <img alt="${first.label}" src="${first.avatar}" />
        <ui-avatar-fallback>${first.initials}</ui-avatar-fallback>
      </ui-avatar>
      <span class="truncate">${first.label}</span>
      ${more}
    </div>`;
  };

  combobox.addEventListener("valuechange", (event) =>
    render(event.detail.value as string[]),
  );
  remove.addEventListener("click", () => {
    combobox.value = [];
    render([]);
  });
}
