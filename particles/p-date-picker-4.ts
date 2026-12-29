import { addDays, formatDateToParts, todayDate } from "@ui-sdk/core/date";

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
  const calendar = root.querySelector<Calendar>("ui-calendar");
  const label = root.querySelector("ui-popover-trigger span");
  if (!calendar || !label) return;

  const today = todayDate();
  const presets: Record<string, string> = {
    "in-3-days": addDays(today, 3),
    "in-a-week": addDays(today, 7),
    today,
    tomorrow: addDays(today, 1),
  };

  calendar.value = today;
  label.textContent = formatDay(today);
  calendar.addEventListener("valuechange", (event) => {
    const { value } = (event as CustomEvent<{ value: string | null }>).detail;
    label.textContent = value ? formatDay(value) : "Pick a date";
  });
  for (const [name, date] of Object.entries(presets)) {
    root
      .querySelector(`[data-preset="${name}"]`)
      ?.addEventListener("click", () => {
        calendar.value = date;
        calendar.month = date.slice(0, 7);
        label.textContent = formatDay(date);
      });
  }
}
