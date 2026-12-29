import "@ui-sdk/web/calendar";
import "./theme.css";
import "./calendar.css";
import { defineSlot, watchRoots } from "./define-slot";

defineSlot("coss-calendar-dropdowns", "calendar-dropdowns");
defineSlot("coss-calendar-months", "calendar-months");
defineSlot("coss-calendar-month", "calendar-month");
defineSlot("coss-calendar-caption", "calendar-caption", {
  "aria-hidden": "true",
});
defineSlot("coss-calendar-week-number", "calendar-week-number");

// UI SDK's calendar has no week-number column. With `show-week-numbers`,
// each week row gains a leading cell with its week number, as DayPicker
// renders for coss's `showWeekNumber`: `getWeek` with the calendar's week
// start and `firstWeekContainsDate: 1` (coss sets no ISO week option).
function weekNumber(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const weekStartsOn = date.getUTCDay();
  const startOfWeek = (day: Date): Date => {
    const start = new Date(day);
    start.setUTCDate(
      start.getUTCDate() - ((start.getUTCDay() - weekStartsOn + 7) % 7),
    );
    return start;
  };
  const weekOneStart = (year: number): Date =>
    startOfWeek(new Date(Date.UTC(year, 0, 1)));
  const start = startOfWeek(date);
  let year = date.getUTCFullYear();
  if (start.getTime() < weekOneStart(year).getTime()) year -= 1;
  else if (start.getTime() >= weekOneStart(year + 1).getTime()) year += 1;
  return (
    1 +
    Math.round(
      (start.getTime() - weekOneStart(year).getTime()) / (7 * 86400000),
    )
  );
}

function weekNumberCell(role: string): HTMLElement {
  const cell = document.createElement("coss-calendar-week-number");
  cell.setAttribute("data-slot", "calendar-week-number");
  cell.setAttribute("role", role);
  return cell;
}

function syncWeekNumbers(calendar: HTMLElement): void {
  const shown = calendar.hasAttribute("show-week-numbers");
  calendar.querySelectorAll<HTMLElement>("ui-calendar-week").forEach((row) => {
    const existing = row.querySelector<HTMLElement>(
      ":scope > [data-slot='calendar-week-number']",
    );
    if (!shown) {
      existing?.remove();
      return;
    }
    const firstDay = row.querySelector<HTMLElement>("ui-calendar-day[value]");
    const week = firstDay
      ? weekNumber(firstDay.getAttribute("value") ?? "")
      : null;
    if (week === null) {
      existing?.remove();
      return;
    }
    const cell = existing ?? weekNumberCell("rowheader");
    if (row.firstElementChild !== cell) row.prepend(cell);
    const label = String(week);
    if (cell.textContent !== label) cell.textContent = label;
  });
  calendar
    .querySelectorAll<HTMLElement>("ui-calendar-weekdays")
    .forEach((weekdays) => {
      const row = weekdays.querySelector<HTMLElement>(
        ":scope > :not(template)",
      );
      if (!row) return;
      const existing = row.querySelector<HTMLElement>(
        ":scope > [data-slot='calendar-week-number']",
      );
      if (!shown) {
        existing?.remove();
        return;
      }
      const cell = existing ?? weekNumberCell("columnheader");
      cell.setAttribute("aria-hidden", "true");
      if (row.firstElementChild !== cell) row.prepend(cell);
    });
}

// UI SDK has one heading for all the months shown; coss gives each month its
// own caption. UI SDK names every grid after its month, so the caption repeats
// the name of the grid it sits with.
function syncCaptions(calendar: HTMLElement): void {
  calendar
    .querySelectorAll<HTMLElement>("coss-calendar-caption")
    .forEach((caption) => {
      const month = caption.parentElement
        ?.querySelector("ui-calendar-grid")
        ?.getAttribute("aria-label");
      if (month && caption.textContent !== month) caption.textContent = month;
    });
}

watchRoots("ui-calendar", (el) => {
  // coss's Calendar defaults fixedWeeks to true, so every month shows six
  // week rows. Mirror that default unless the markup opts out.
  if (!el.hasAttribute("fixed-weeks")) el.setAttribute("fixed-weeks", "");
  Object.defineProperty(el, "showWeekNumbers", {
    configurable: true,
    enumerable: true,
    get: () => el.hasAttribute("show-week-numbers"),
    set: (value: boolean) => {
      el.toggleAttribute("show-week-numbers", Boolean(value));
    },
  });
  const sync = (): void => {
    syncWeekNumbers(el);
    syncCaptions(el);
  };
  sync();
  new MutationObserver(sync).observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-label", "show-week-numbers"],
  });
});
