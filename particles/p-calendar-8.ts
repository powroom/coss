import { addDays, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<HTMLElement & { value: string[] | null }>(
    "ui-calendar",
  );
  const today = todayDate();
  if (calendar)
    calendar.value = [-17, 2, 6, 8].map((days) => addDays(today, days));
}
