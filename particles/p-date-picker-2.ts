import { formatDate, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & { month: string; value: string[] | null };

const formatDay = (date: string) =>
  formatDate(date, "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function mount(root: HTMLElement) {
  const popover = root.querySelector("ui-popover");
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const label = root.querySelector("ui-popover-trigger span");
  if (!popover || !calendar || !label) return;

  const show = (range: string[] | null) => {
    label.textContent = range
      ? range.map(formatDay).join(" - ")
      : "Pick a date range";
  };

  calendar.addEventListener("valuechange", (event) => {
    show((event as CustomEvent<{ value: string[] | null }>).detail.value);
  });
  // The first press chooses a range of one day until the second one extends it.
  calendar.addEventListener("anchorchange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    show(value ? [value, value] : calendar.value);
  });
  // Every time the popover opens, the calendar starts at the chosen date's month.
  popover.addEventListener("openchange", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      calendar.month = (calendar.value?.[0] ?? todayDate()).slice(0, 7);
    }
  });
}
