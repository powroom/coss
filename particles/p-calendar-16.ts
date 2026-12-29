import { addDays, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<
    HTMLElement & { month: string; value: string | null }
  >("ui-calendar");
  if (!calendar) return;
  const today = todayDate();
  const selected = addDays(today, -28);
  calendar.value = selected;
  calendar.month = selected.slice(0, 7);
  root.querySelector("ui-button button")?.addEventListener("click", () => {
    calendar.value = today;
    calendar.month = today.slice(0, 7);
  });
}
