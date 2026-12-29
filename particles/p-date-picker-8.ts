import { formatDateToParts, todayDate } from "@ui-sdk/core/date";

type Calendar = HTMLElement & { month: string; value: string | null };

// The day as an ordinal, like date-fns "PPP": "December 21st, 2026".
const ordinal = new Intl.PluralRules("en-US", { type: "ordinal" });
const suffixes: Record<string, string> = {
  few: "rd",
  one: "st",
  other: "th",
  two: "nd",
};
const formatDay = (date: string) =>
  formatDateToParts(date, "en-US", { dateStyle: "long" })
    .map(({ type, value }) =>
      type === "day"
        ? `${value}${suffixes[ordinal.select(Number(value))]}`
        : value,
    )
    .join("");

export function mount(root: HTMLElement) {
  const popover = root.querySelector<HTMLElement>("ui-popover");
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const button = root.querySelector("ui-popover-trigger button");
  const label = root.querySelector("ui-popover-trigger span");
  if (!popover || !calendar || !button || !label) return;

  calendar.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    label.textContent = value ? formatDay(value) : "Pick a date";
    button.toggleAttribute("data-placeholder", !value);
  });
  // Every time the popover opens, the calendar starts at the chosen date's month.
  popover.addEventListener("openchange", (event) => {
    if ((event as CustomEvent<{ value: boolean }>).detail.value) {
      calendar.month = (calendar.value ?? todayDate()).slice(0, 7);
    }
  });
}
