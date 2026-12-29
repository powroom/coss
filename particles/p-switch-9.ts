type Day = (typeof days)[number];
type Kind = "start" | "end";
type Range = { id: number; start: string; end: string };
type Combobox = HTMLElement & {
  items: { label: string; value: string }[];
  value: string;
};
type CheckboxGroup = HTMLElement & { value: string[] };
type Popover = HTMLElement & { open: boolean };
type Button = HTMLElement & { disabled: boolean };
type Switch = HTMLElement & { checked: boolean };

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const timeOptions = Array.from({ length: 96 }, (_, i) => {
  const hours = Math.floor(i / 4);
  const minutes = (i % 4) * 15;
  const period = hours < 12 ? "AM" : "PM";
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
});
const startTimeOptions = timeOptions.slice(0, -1);
const timeIndex = (time: string) => timeOptions.indexOf(time);
const toItems = (times: string[]) =>
  times.map((time) => ({ label: time, value: time }));

let rangeId = 0;
const createRange = (start: string, end: string): Range => ({
  end,
  id: ++rangeId,
  start,
});

const copySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-copy" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>`;
const plusSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>`;
const searchSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>`;
const xSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>`;

function timeCombobox(day: Day, range: Range, kind: Kind) {
  const label = `${day} ${kind} time`;
  return `<ui-combobox
    auto-highlight
    data-kind="${kind}"
    default-value="${range[kind]}"
  >
    <ui-combobox-trigger>
      <button
        aria-label="${label}"
        class="coss-button w-24 font-normal tabular-nums"
        data-size="sm"
        data-variant="outline"
        id="hours-${range.id}-${kind}"
      >
        <span>${range[kind]}</span>
      </button>
    </ui-combobox-trigger>
    <ui-combobox-content aria-label="${label}" class="min-w-44" hidden>
      <div class="border-b p-2">
        <coss-combobox-input-group>
          <coss-combobox-start-addon aria-hidden="true">
            ${searchSvg}
          </coss-combobox-start-addon>
          <ui-combobox-input>
            <input
              autofocus
              class="rounded-md before:rounded-[calc(var(--radius-md)-1px)]"
              data-size="sm"
              placeholder="Search time"
            />
          </ui-combobox-input>
        </coss-combobox-input-group>
      </div>
      <ui-scroll-area
        data-overscroll-contain
        data-scroll-fade
        data-scrollbar-gutter
      >
        <ui-scroll-area-viewport>
          <ui-scroll-area-content>
            <ui-combobox-list></ui-combobox-list>
            <ui-combobox-empty>No times found.</ui-combobox-empty>
            <ui-combobox-status></ui-combobox-status>
          </ui-scroll-area-content>
        </ui-scroll-area-viewport>
        <ui-scroll-area-scrollbar orientation="vertical">
          <ui-scroll-area-thumb></ui-scroll-area-thumb>
        </ui-scroll-area-scrollbar>
      </ui-scroll-area>
    </ui-combobox-content>
    <template>
      <ui-combobox-item>
        <ui-combobox-item-indicator></ui-combobox-item-indicator>
        <ui-combobox-item-text class="tabular-nums"></ui-combobox-item-text>
      </ui-combobox-item>
    </template>
  </ui-combobox>`;
}

function rangeRow(day: Day, range: Range) {
  return `<div class="flex items-center gap-2" data-range="${range.id}">
    <coss-group aria-label="${day} time range">
      <label
        class="font-medium"
        data-slot="group-text"
        for="hours-${range.id}-start"
      >
        From
      </label>
      <ui-separator
        class="coss-group-separator"
        orientation="vertical"
      ></ui-separator>
      ${timeCombobox(day, range, "start")}
      <ui-separator
        class="coss-group-separator"
        orientation="vertical"
      ></ui-separator>
      <label
        class="font-medium"
        data-slot="group-text"
        for="hours-${range.id}-end"
      >
        To
      </label>
      <ui-separator
        class="coss-group-separator"
        orientation="vertical"
      ></ui-separator>
      ${timeCombobox(day, range, "end")}
    </coss-group>
    <ui-tooltip delay="0">
      <ui-tooltip-trigger>
        <ui-button>
          <button data-delete data-size="icon-sm" data-variant="ghost">
            ${xSvg}
          </button>
        </ui-button>
      </ui-tooltip-trigger>
      <ui-tooltip-content>Delete range</ui-tooltip-content>
    </ui-tooltip>
  </div>`;
}

function dayRow(day: Day, available: boolean) {
  const targets = days
    .filter((target) => target !== day)
    .map(
      (target) => `<ui-label>
        <ui-checkbox value="${target}">
          <ui-checkbox-indicator></ui-checkbox-indicator>
        </ui-checkbox>
        ${target}
      </ui-label>`,
    )
    .join("");
  return `<div
    class="flex flex-col gap-4 py-3 first:pt-0 last:pb-0 md:flex-row md:flex-wrap md:items-start"
    data-day="${day}"
  >
    <ui-label class="flex h-8 w-30 shrink-0 items-center gap-2.5 sm:h-7">
      <ui-switch${available ? " default-checked" : ""}>
        <ui-switch-thumb></ui-switch-thumb>
      </ui-switch>
      ${day}
    </ui-label>
    <div class="flex w-full min-w-0 items-start gap-4 md:flex-1">
      <div class="flex min-w-0 flex-col gap-2" data-ranges></div>
      <div class="ml-auto flex shrink-0 gap-1">
        <ui-tooltip delay="0">
          <ui-tooltip-trigger>
            <ui-button data-add>
              <button
                aria-label="Add time range to ${day}"
                data-size="icon-sm"
                data-variant="ghost"
              >
                ${plusSvg}
              </button>
            </ui-button>
          </ui-tooltip-trigger>
          <ui-tooltip-content>Add range</ui-tooltip-content>
        </ui-tooltip>
        <ui-popover>
          <ui-tooltip delay="0">
            <ui-tooltip-trigger>
              <ui-popover-trigger>
                <ui-button data-copy>
                  <button
                    aria-label="Copy ${day} times to other days"
                    data-size="icon-sm"
                    data-variant="ghost"
                  >
                    ${copySvg}
                  </button>
                </ui-button>
              </ui-popover-trigger>
            </ui-tooltip-trigger>
            <ui-tooltip-content>Copy to other days</ui-tooltip-content>
          </ui-tooltip>
          <ui-popover-content
            align="end"
            aria-label="Copy ${day} times to other days"
            class="w-44"
            hidden
          >
            <div class="flex flex-col gap-3">
              <div class="font-medium text-foreground text-sm">
                Copy times to
              </div>
              <ui-checkbox-group aria-label="Copy ${day} times to">
                ${targets}
              </ui-checkbox-group>
              <ui-button data-apply disabled>
                <button data-size="sm">Apply</button>
              </ui-button>
            </div>
          </ui-popover-content>
        </ui-popover>
      </div>
    </div>
  </div>`;
}

export function mount(root: HTMLElement) {
  const container = root.querySelector<HTMLElement>("[data-days]");
  if (!container) return;

  const availability: Record<Day, Range[]> = {
    Friday: [createRange("9:00 AM", "5:00 PM")],
    Monday: [createRange("9:00 AM", "5:00 PM")],
    Saturday: [],
    Sunday: [],
    Thursday: [createRange("9:00 AM", "5:00 PM")],
    Tuesday: [
      createRange("9:00 AM", "1:00 PM"),
      createRange("3:00 PM", "5:00 PM"),
    ],
    Wednesday: [createRange("9:00 AM", "5:00 PM")],
  };

  const find = <T extends Element = HTMLElement>(
    parent: ParentNode,
    selector: string,
  ) => parent.querySelector(selector) as T;

  const updateCombobox = (
    row: HTMLElement,
    kind: Kind,
    value: string,
    times: string[],
  ) => {
    const combobox = find<Combobox>(row, `[data-kind="${kind}"]`);
    combobox.items = toItems(times);
    combobox.value = value;
    find(combobox, "ui-combobox-trigger span").textContent = value;
  };

  // Redraws one day and keeps the elements of the ranges that stay.
  const update = (day: Day) => {
    const ranges = availability[day];
    const row = find(container, `[data-day="${day}"]`);
    const list = find(row, "[data-ranges]");
    for (const el of [...list.children] as HTMLElement[]) {
      if (!ranges.some((range) => String(range.id) === el.dataset.range))
        el.remove();
    }
    for (const range of ranges) {
      if (!list.querySelector(`[data-range="${range.id}"]`))
        list.insertAdjacentHTML("beforeend", rangeRow(day, range));
      const el = find(list, `[data-range="${range.id}"]`);
      updateCombobox(el, "start", range.start, startTimeOptions);
      updateCombobox(
        el,
        "end",
        range.end,
        timeOptions.slice(timeIndex(range.start) + 1),
      );
      find(el, "[data-delete]").setAttribute(
        "aria-label",
        `Delete ${range.start} to ${range.end} on ${day}`,
      );
    }
    if (ranges.length === 0) {
      list.innerHTML = `<p class="flex h-8 items-center text-muted-foreground sm:h-7 sm:text-sm">Unavailable</p>`;
    }
    const last = ranges[ranges.length - 1];
    find<Switch>(row, "ui-switch").checked = ranges.length > 0;
    find<Button>(row, "[data-add]").disabled = last
      ? timeIndex(last.end) >= timeOptions.length - 2
      : false;
    find<Button>(row, "[data-copy]").disabled = ranges.length === 0;
  };

  const setRanges = (day: Day, ranges: Range[]) => {
    availability[day] = ranges;
    update(day);
  };

  const addRange = (day: Day) => {
    const ranges = availability[day];
    const last = ranges[ranges.length - 1];
    if (!last) {
      setRanges(day, [createRange("9:00 AM", "5:00 PM")]);
      return;
    }
    const startIndex = Math.min(
      timeIndex(last.end) + 4,
      timeOptions.length - 2,
    );
    const endIndex = Math.min(startIndex + 4, timeOptions.length - 1);
    setRanges(day, [
      ...ranges,
      createRange(timeOptions[startIndex] ?? "", timeOptions[endIndex] ?? ""),
    ]);
  };

  const changeRange = (range: Range, kind: Kind, value: string): Range => {
    if (kind === "end") return { ...range, end: value };
    // A start past the end moves the end an hour after it.
    const end =
      timeIndex(value) >= timeIndex(range.end)
        ? (timeOptions[
            Math.min(timeIndex(value) + 4, timeOptions.length - 1)
          ] ?? range.end)
        : range.end;
    return { ...range, end, start: value };
  };

  container.innerHTML = days
    .map((day) => dayRow(day, availability[day].length > 0))
    .join("");
  days.forEach(update);

  const dayOf = (target: EventTarget | null) =>
    (target as Element).closest<HTMLElement>("[data-day]")?.dataset.day as Day;

  container.addEventListener("click", (event) => {
    const target = event.target as Element;
    const day = dayOf(target);
    if (target.closest("[data-add]")) addRange(day);
    const deleted = target
      .closest("[data-delete]")
      ?.closest<HTMLElement>("[data-range]");
    if (deleted) {
      setRanges(
        day,
        availability[day].filter(
          (range) => String(range.id) !== deleted.dataset.range,
        ),
      );
    }
    if (target.closest("[data-apply]")) {
      const popover = target.closest("ui-popover") as Popover;
      const copies = find<CheckboxGroup>(popover, "ui-checkbox-group")
        .value as Day[];
      for (const copy of copies) {
        setRanges(
          copy,
          availability[day].map((range) => createRange(range.start, range.end)),
        );
      }
      popover.open = false;
    }
  });

  // The events of the elements do not bubble, so the container listens on their way down.
  container.addEventListener(
    "checkedchange",
    (event) => {
      const target = event.target as Element;
      if (!target.matches("ui-switch")) return;
      const checked = (event as CustomEvent<{ value: boolean }>).detail.value;
      setRanges(
        dayOf(target),
        checked ? [createRange("9:00 AM", "5:00 PM")] : [],
      );
    },
    { capture: true },
  );

  container.addEventListener(
    "valuechange",
    (event) => {
      const target = event.target as HTMLElement;
      const { value } = (
        event as CustomEvent<{ value: string | string[] | null }>
      ).detail;
      if (target.matches("ui-checkbox-group")) {
        find<Button>(
          target.closest("ui-popover") as Popover,
          "[data-apply]",
        ).disabled = !value?.length;
      }
      if (target.matches("ui-combobox") && typeof value === "string") {
        const day = dayOf(target);
        const id = target.closest<HTMLElement>("[data-range]")?.dataset.range;
        const kind = target.dataset.kind as Kind;
        setRanges(
          day,
          availability[day].map((range) =>
            String(range.id) === id ? changeRange(range, kind, value) : range,
          ),
        );
      }
    },
    { capture: true },
  );

  container.addEventListener(
    "openchange",
    (event) => {
      const target = event.target as Element;
      if (
        !target.matches("ui-popover") ||
        !(event as CustomEvent<{ value: boolean }>).detail.value
      )
        return;
      find<CheckboxGroup>(target, "ui-checkbox-group").value = [];
      find<Button>(target, "[data-apply]").disabled = true;
    },
    { capture: true },
  );
}
