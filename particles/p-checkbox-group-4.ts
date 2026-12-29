export function mount(root: HTMLElement) {
  const [all, users] = root.querySelectorAll("ui-checkbox-group");
  if (!all || !users) return;
  const isUser = (id: string) => (users.allValues ?? []).includes(id);

  // The outer group holds the inner one's values too, so its parent box counts every permission.
  users.addEventListener("valuechange", (event) => {
    all.value = [
      ...(all.value ?? []).filter((id) => !isUser(id)),
      ...event.detail.value,
    ];
  });
  all.addEventListener("valuechange", (event) => {
    users.value = event.detail.value.filter(isUser);
  });
}
