import { formatDate, todayDate } from "@ui-sdk/core/date";

const badge = (text: string) =>
  `<coss-badge data-variant="secondary">${text}</coss-badge>`;

export function mount(root: HTMLElement) {
  const popover = root.querySelector("ui-popover");
  const calendar = root.querySelector<HTMLElement & { month: string }>(
    "ui-calendar",
  );
  const label = root.querySelector("ui-popover-trigger span");
  if (!popover || !calendar || !label) return;

  calendar.addEventListener("valuechange", (event) => {
    const dates = (event as CustomEvent<{ value: string[] }>).detail.value;
    const shown = dates
      .slice(0, 3)
      .map((date) =>
        formatDate(date, "en-US", { day: "numeric", month: "short" }),
      );
    if (dates.length > 3) shown.push(`+${dates.length - 3}`);
    label.innerHTML = shown.map(badge).join("") || "<span>Pick dates</span>";
  });
  // Every time the popover opens, the calendar starts at the current month.
  popover.addEventListener("openchange", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      calendar.month = todayDate().slice(0, 7);
    }
  });
}
