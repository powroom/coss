import { addDays, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<HTMLElement & { unavailable: unknown }>(
    "ui-calendar",
  );
  if (!calendar) return;
  const today = todayDate();
  calendar.unavailable = [
    { before: today },
    today,
    { weekday: [0, 6] },
    { from: addDays(today, 14), to: addDays(today, 16) },
    { from: addDays(today, 23), to: addDays(today, 24) },
  ];
}
