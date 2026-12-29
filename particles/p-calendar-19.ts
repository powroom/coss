import { formatDate, todayDate } from "@ui-sdk/core/date";

export function mount(root: HTMLElement) {
  const calendar = root.querySelector<
    HTMLElement & { unavailable: unknown; value: string | null }
  >("ui-calendar");
  const day = root.querySelector("[data-day]");
  const times = root.querySelector<HTMLElement & { value: string[] }>(
    "ui-toggle-group",
  );
  if (!calendar || !day || !times) return;

  const show = (date: string) => {
    day.textContent = `${formatDate(date, "en-US", { weekday: "long" })}, ${Number(date.slice(8))}`;
  };

  const today = todayDate();
  calendar.unavailable = { before: today };
  calendar.value = today;
  show(today);
  calendar.addEventListener("valuechange", (event) => {
    show((event as CustomEvent<{ value: string }>).detail.value);
    times.value = [];
  });
}
