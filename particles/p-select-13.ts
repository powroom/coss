export function mount(root: HTMLElement) {
  const select = root.querySelector<HTMLElement & { value: string | null }>(
    "ui-select",
  );
  const list = root.querySelector("ui-select-list");
  if (!select || !list) return;

  const timezones = Intl.supportedValuesOf("timeZone").map((timezone) => {
    const formatter = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(new Date());
    const offset =
      parts.find((part) => part.type === "timeZoneName")?.value || "";
    const modifiedOffset = offset === "GMT" ? "GMT+0" : offset;
    const offsetMatch = offset.match(/GMT([+-]?)(\d+)(?::(\d+))?/);
    const sign = offsetMatch?.[1] === "-" ? -1 : 1;
    const hours = Number.parseInt(offsetMatch?.[2] || "0", 10);
    const minutes = Number.parseInt(offsetMatch?.[3] || "0", 10);
    return {
      label: `(${modifiedOffset}) ${timezone.replace(/_/g, " ")}`,
      numericOffset: sign * (hours * 60 + minutes),
      value: timezone,
    };
  });
  timezones.sort((a, b) => a.numericOffset - b.numericOffset);

  list.innerHTML = timezones
    .map(
      (item) =>
        `<ui-select-item value="${item.value}">
          <ui-select-item-indicator></ui-select-item-indicator>
          <ui-select-item-text>${item.label}</ui-select-item-text>
        </ui-select-item>`,
    )
    .join("");

  const value = root.querySelector("ui-select-value");
  const show = (timezone: string | null) => {
    const item = timezones.find((item) => item.value === timezone);
    if (value && item) {
      value.innerHTML = `<span class="truncate">${item.label}</span>`;
    }
  };
  select.value = "Europe/London";
  show(select.value);
  select.addEventListener("valuechange", (event) => {
    show((event as CustomEvent<{ value: string | null }>).detail.value);
  });
}
