const users = [
  {
    delay: 3000,
    fallback: "SJ",
    followers: "15k",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&dpr=2&q=80",
    name: "Sarah Johnson",
    role: "Design Engineer",
  },
  {
    delay: 4000,
    fallback: "MA",
    followers: "8k",
    image:
      "https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1?w=80&h=80&dpr=2&q=80",
    name: "Mark Bennett Andersson",
    role: "Product Designer",
  },
  {
    delay: 3400,
    fallback: "AR",
    followers: "12k",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&dpr=2&q=80",
    name: "Alex Rivera",
    role: "UI/UX Designer",
  },
];

const usersIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users-round size-3 shrink-0" aria-hidden="true"><path d="M18 21a8 8 0 0 0-16 0"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"></path></svg>`;
const userPlusIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-plus" aria-hidden="true"><path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M19 16v6"></path><path d="M22 19h-6"></path></svg>`;

export function mount(root: HTMLElement): () => void {
  const timers: number[] = [];
  root.querySelectorAll(":scope > div > div").forEach((row, index) => {
    const user = users[index];
    if (!user) return;
    timers.push(
      window.setTimeout(() => {
        row.innerHTML = `
          <ui-avatar class="[--avatar-size:--spacing(10)]">
            <img alt="${user.name}" src="${user.image}" />
            <ui-avatar-fallback>${user.fallback}</ui-avatar-fallback>
          </ui-avatar>
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <h4 class="line-clamp-1 font-medium text-sm">${user.name}</h4>
            <div class="flex items-center gap-3 text-muted-foreground text-xs">
              <span class="truncate">${user.role}</span>
              <div class="flex min-w-0 items-center gap-1">
                ${usersIcon}
                <span class="truncate">
                  ${user.followers}<span class="max-sm:hidden"> followers</span>
                </span>
              </div>
            </div>
          </div>
          <ui-button>
            <button data-size="xs">${userPlusIcon}Follow</button>
          </ui-button>
        `;
      }, user.delay),
    );
  });
  return () => {
    for (const timer of timers) window.clearTimeout(timer);
  };
}
